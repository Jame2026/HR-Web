import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../../middleware/validation/validate.middleware.js';
import { employmentContractController } from '../controllers/employment-contract.controller.js';
import { AdvanceContractSchema, ContractListSchema, CreateContractSchema, UpdateContractSchema } from '../validators/employment-contract.validator.js';

const router = Router();
router.use(authenticate);
router.get('/', validateQuery(ContractListSchema), employmentContractController.list);
router.post('/', validateBody(CreateContractSchema), employmentContractController.create);
router.get('/:id', employmentContractController.get);
router.patch('/:id', validateBody(UpdateContractSchema), employmentContractController.update);
router.post('/:id/advance', validateBody(AdvanceContractSchema), employmentContractController.advance);

export const employmentContractRoutes = router;
