/** Capture FileSystemEntry handles before the drop event expires. Readers return directories in chunks. */
async function readEntry(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isFile)
    return new Promise((resolve, reject) => {
      (entry as FileSystemFileEntry).file((file) => resolve([file]), reject);
    });
  if (!entry.isDirectory) return [];
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  const files: File[] = [];
  for (;;) {
    const entries = await new Promise<FileSystemEntry[]>((resolve, reject) => {
      reader.readEntries(resolve, reject);
    });
    if (!entries.length) return files;
    for (const child of entries) files.push(...(await readEntry(child)));
  }
}

export async function droppedFiles(data: DataTransfer): Promise<File[]> {
  const fallback = Array.from(data.files);
  const batches = Array.from(data.items)
    .filter(({ kind }) => kind === 'file')
    .map((item) => {
      const entry = 'webkitGetAsEntry' in item ? item.webkitGetAsEntry() : null;
      if (entry) return readEntry(entry);
      const file = item.getAsFile();
      return Promise.resolve(file ? [file] : []);
    });
  return batches.length ? (await Promise.all(batches)).flat() : fallback;
}
