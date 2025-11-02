import fg from 'fast-glob';
import { ApplyMappingOptions } from './types';

/**
 * Find all files matching a glob pattern
 * @param pattern Glob pattern to match
 * @param options Apply mapping options
 * @returns Array of file paths
 */
export async function findFiles(
  pattern: string,
  options: ApplyMappingOptions = {}
): Promise<string[]> {
  const {
    baseDir = process.cwd(),
    followSymlinks = true,
    maxFiles,
    fileFilter,
  } = options;

  const files = await fg(pattern, {
    cwd: baseDir,
    absolute: true,
    followSymbolicLinks: followSymlinks,
    onlyFiles: true,
    ignore: ['**/node_modules/**', '**/.git/**', '**/dist/**', '**/build/**'],
  });

  let filteredFiles = files;

  // Apply custom file filter if provided
  if (fileFilter) {
    filteredFiles = files.filter(fileFilter);
  }

  // Limit number of files if specified
  if (maxFiles !== undefined && maxFiles > 0) {
    filteredFiles = filteredFiles.slice(0, maxFiles);
  }

  return filteredFiles;
}
