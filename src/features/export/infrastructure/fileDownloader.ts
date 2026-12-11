import type { IFileDownloader } from "../domain/ports";

const webFileDownloader: IFileDownloader = {
  async downloadBlob(blob: Blob, filename: string): Promise<void> {
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Not right away: some browsers (Safari, older Firefox) start reading
    // the blob after click() returns, and a revoked URL fails the download.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },
};

let _downloader: IFileDownloader = webFileDownloader;

export function setFileDownloader(downloader: IFileDownloader): void {
  _downloader = downloader;
}

export function getFileDownloader(): IFileDownloader {
  return _downloader;
}

export function triggerDownloadBlob(
  blob: Blob,
  filename: string,
): Promise<void> {
  return _downloader.downloadBlob(blob, filename);
}
