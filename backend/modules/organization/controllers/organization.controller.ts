import { Router } from 'express';
import { organizationAccessController } from './organization-access.controller.js';
import { organizationCatalogController } from './organization-catalog.controller.js';
import { organizationReferenceController } from './organization-reference.controller.js';
import { organizationStructureController } from './organization-structure.controller.js';
import { organizationPositionController } from './organization-position.controller.js';
import { organizationContractTypeController } from './organization-contract-type.controller.js';

const router = Router();
router.use(organizationPositionController);
router.use(organizationStructureController);
router.use(organizationReferenceController);
router.use(organizationCatalogController);
router.use(organizationContractTypeController);
router.use(organizationAccessController);

export const organizationController = router;
