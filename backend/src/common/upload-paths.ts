import path from 'node:path';

export function resolveUploadsRoot(): string {
  const configured = process.env.UPLOADS_DIR?.trim();
  return configured
    ? path.resolve(configured)
    : path.resolve(process.cwd(), 'uploads');
}

export function resolveUploadsSubdir(
  subdir: 'assignments' | 'submissions',
): string {
  return path.resolve(resolveUploadsRoot(), subdir);
}

export function resolveStoredUploadPath(
  storedPath: string,
  subdir: 'assignments' | 'submissions',
): string | null {
  const allowedDir = resolveUploadsSubdir(subdir);
  const normalizedStored = storedPath.replace(/\\/g, '/');
  const marker = `uploads/${subdir}/`;
  const markerIndex = normalizedStored.lastIndexOf(marker);

  const candidate =
    markerIndex !== -1
      ? path.resolve(
          allowedDir,
          normalizedStored.slice(markerIndex + marker.length),
        )
      : path.isAbsolute(storedPath)
        ? path.resolve(storedPath)
        : path.resolve(resolveUploadsRoot(), storedPath);

  if (!candidate.startsWith(allowedDir + path.sep)) {
    return null;
  }

  return candidate;
}
