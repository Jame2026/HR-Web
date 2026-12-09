let currentSyncCursor = new Date().toISOString();

export function getSyncCursor(): string {
  return currentSyncCursor;
}

export function bumpSyncCursor(): void {
  currentSyncCursor = new Date().toISOString();
}

export function syncMutationMiddleware(
  req: import('express').Request,
  res: import('express').Response,
  next: import('express').NextFunction
) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        bumpSyncCursor();
      }
    });
  }
  next();
}
