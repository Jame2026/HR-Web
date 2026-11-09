# Task 12 file map

| Previous path | Current path | Owner / purpose |
| --- | --- | --- |
| `server/routes/documents/documents.routes.ts` | `server/modules/documents-storage/routes/documents.routes.ts` | Document library, create/update/delete and download tracking routes |
| `server/routes/documents/document-folder.routes.ts` | `server/modules/documents-storage/routes/document-folder.routes.ts` | Folder create/update/delete routes |
| `server/routes/documents/storage.routes.ts` | `server/modules/documents-storage/routes/storage.routes.ts` | Presigned upload/download and object deletion routes |
| `server/controllers/document.controller.ts` | `server/modules/documents-storage/controllers/document.controller.ts` | Document request validation, access checks and responses |
| `server/controllers/document-folder.controller.ts` | `server/modules/documents-storage/controllers/document-folder.controller.ts` | Folder request validation, access checks and responses |
| `server/controllers/storage.controller.ts` | `server/modules/documents-storage/controllers/storage.controller.ts` | Storage request handling |
| `server/services/document.service.ts` | `server/modules/documents-storage/services/document.service.ts` | Metadata persistence, visibility and download tracking |
| `server/services/document-folder.service.ts` | `server/modules/documents-storage/services/document-folder.service.ts` | Folder hierarchy and database persistence |
| `server/services/storage.service.ts` | `server/shared/storage/storage.service.ts` | Shared S3-compatible object storage adapter |
| `server/validators/storage.validator.ts` | `server/modules/documents-storage/validators/storage.validator.ts` | Storage key and upload request validation |
| `server/middleware/guards/storage-*.middleware.ts` | `server/modules/documents-storage/guards/` | Employee, candidate, avatar, outside-work, onboarding and contract object access rules |
| `server/routes/index.ts` | Same | Root API imports the three route exports from the module entry point at their original mount positions |

Legacy route/controller/service/validator/guard files re-export the module implementations to preserve existing imports without creating duplicate instances.
