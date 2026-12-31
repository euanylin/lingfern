import { portableFileName } from '../shared/exportName';

export function downloadTextFile(name: string, text: string, type: string) {
  downloadBlob(name, new Blob([text], { type }));
}

export function downloadBlob(name: string, blob: Blob) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  try {
    link.href = url;
    link.download = portableFileName(name);
    document.body.appendChild(link);
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    link.remove();
  }
}
