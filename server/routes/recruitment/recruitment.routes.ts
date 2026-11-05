import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { candidateRoutes } from './candidate.routes.js';
import { recruitmentJobRoutes } from './recruitment-job.routes.js';
import { hiringRequestRoutes } from './hiring-request.routes.js';
import { offerLetterRoutes } from './offer-letter.routes.js';
import { employmentContractRoutes } from '../employees/employment-contract.routes.js';
import { hireDataController } from '../../controllers/hire-data.controller.js';
import { recruitmentTemplateController } from '../../controllers/recruitment-template.controller.js';

const router = Router();
router.use(authenticate);
router.use(candidateRoutes);
router.use(recruitmentJobRoutes);
router.use('/hiring-requests', hiringRequestRoutes);
router.use('/offers', offerLetterRoutes);
router.use('/contracts', employmentContractRoutes);
router.get('/hire-data', hireDataController.get);
router.get('/jd-templates', recruitmentTemplateController.list);
router.post('/jd-templates', recruitmentTemplateController.create);
router.patch('/jd-templates/:id', recruitmentTemplateController.update);
router.delete('/jd-templates/:id', recruitmentTemplateController.remove);

export const recruitmentRoutes = router;
