import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../../controllers/base.controller.js';
import { BiometricService, biometricService } from '../integrations/biometric/biometric.service.js';
import { logger } from '../../../config/logger.js';
import { upload } from '../integrations/biometric/migration-lifecycle.service.js';
import { markPunchProcessed, storeNewPunches, type StoredPunch } from '../integrations/biometric/punch-ingest.js';

export class BiometricController extends BaseController {
  constructor(private readonly service: BiometricService = biometricService) {
    super();
  }

  /**
   * Processes punches one by one, in the order the device sent them.
   * A failing punch stays stored as unprocessed and doesn't drop the rest of the batch.
   */
  private async processPunchesInBackground(punches: StoredPunch[]): Promise<void> {
    for (const { rawLogId, punch } of punches) {
      try {
        // Sequential on purpose: punch order matters for check-in/check-out logic
        const attendanceId = await this.service.processPunchRecord(punch); // NOSONAR
        if (attendanceId) await markPunchProcessed(rawLogId, attendanceId);
      } catch (err) {
        logger.error('[ZKTeco ADMS] Failed to process punch record:', err);
      }
    }
  }

  /** Verified serial set by the biometric device guard. */
  private deviceSerial(req: Request, res: Response): string {
    const verified = res.locals.biometricDeviceSerial;
    if (typeof verified === 'string' && verified) return verified;
    return (req.query.SN || req.query.sn || '') as string;
  }

  /**
   * Handles GET and POST /iclock/cdata
   */
  handleCdata = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sn = this.deviceSerial(req, res);
      const table = ((req.query.table || '') as string).toUpperCase();

      // 1. GET /iclock/cdata: Handshake & Config
      if (req.method === 'GET') {
        logger.info(`[ZKTeco ADMS] Handshake from Device SN: ${sn || 'Unknown'}`);
        if (sn) {
          await this.service.recordDeviceActivity(sn);
        }

        const configResponse = this.service.getConfigResponse(sn);
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Content-Length', Buffer.byteLength(configResponse));
        return res.status(200).send(configResponse);
      }

      // 2. POST /iclock/cdata: Attendance Punch Ingestion
      if (req.method === 'POST') {
        const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
        logger.info(`[ZKTeco ADMS] Data received from SN: ${sn}, Table: ${table || 'ATTLOG'}`);

        if (table === 'ATTLOG' || !table) {
          const punches = this.service.parseAttLogLines(rawBody, sn);
          logger.info(`[ZKTeco ADMS] Found ${punches.length} punch records to process.`);

          // Saved first: once acknowledged, the device will not send them again.
          const stored = await storeNewPunches(sn, punches);
          res.setHeader('Content-Type', 'text/plain');
          res.status(200).send(`OK: ${punches.length}\r\n`);

          // Process punches asynchronously in background (fire-and-forget, errors handled inside)
          void this.processPunchesInBackground(stored);
          return;
        }

        // Other tables (e.g. OPERLOG, USER) matter only while this device is the source of a migration.
        const { updated, rejected } = await upload(sn, rawBody);
        if (updated || rejected.length) {
          logger.info(`[ZKTeco ADMS] Migration data from SN: ${sn}: ${updated} updated, ${rejected.length} rejected.`);
        }
        res.setHeader('Content-Type', 'text/plain');
        return res.status(200).send('OK\r\n');
      }

      res.setHeader('Content-Type', 'text/plain');
      return res.status(200).send('OK\r\n');
    } catch (err) {
      next(err);
    }
  };

  /**
   * Handles GET /iclock/getrequest: Heartbeat & Command Polling
   */
  handleGetRequest = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sn = this.deviceSerial(req, res);
      logger.info(`[ZKTeco ADMS] Heartbeat getrequest from SN: ${sn || 'Unknown'}`);

      const responseText = await this.service.handleHeartbeatAndCommands(sn);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.status(200).send(responseText);
    } catch (err) {
      next(err);
    }
  };

  /**
   * Handles POST /iclock/devicecmd: Command Execution Acknowledgment
   */
  handleDeviceCmd = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sn = this.deviceSerial(req, res);
      const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);

      await this.service.handleCommandAck(sn, rawBody);
      res.setHeader('Content-Type', 'text/plain');
      return res.status(200).send('OK\r\n');
    } catch (err) {
      next(err);
    }
  };
}

export const biometricController = new BiometricController();