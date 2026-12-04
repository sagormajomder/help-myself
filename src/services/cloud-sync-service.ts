import type { CloudSyncPayloadV1 } from '@/types/auth';
import { parseCloudSyncPayload } from '@/utils/backup-sync-utils';

const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';
export const CLOUD_BACKUP_FILENAME = 'help-myself-cloud-v1.json';

export class CloudSyncHttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'CloudSyncHttpError';
    this.status = status;
  }
}

export interface RemoteBackupMeta {
  id: string;
  modifiedTime?: string;
}

export async function findCloudBackupFile(
  accessToken: string
): Promise<RemoteBackupMeta | null> {
  const query = encodeURIComponent(
    `name = '${CLOUD_BACKUP_FILENAME}' and trashed = false`
  );
  const url = `${DRIVE_FILES_URL}?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)&pageSize=1`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new CloudSyncHttpError(
      response.status,
      `Drive list failed (${response.status})`
    );
  }

  const data = (await response.json()) as {
    files?: { id?: string; modifiedTime?: string }[];
  };
  const first = data.files?.[0];
  if (!first?.id) return null;

  return {
    id: first.id,
    modifiedTime: first.modifiedTime,
  };
}

export async function downloadCloudBackup(
  accessToken: string,
  fileId: string
): Promise<CloudSyncPayloadV1 | null> {
  const url = `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?alt=media`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new CloudSyncHttpError(
      response.status,
      `Drive download failed (${response.status})`
    );
  }

  const parsed: unknown = await response.json();
  return parseCloudSyncPayload(parsed);
}

export async function uploadCloudBackup(
  accessToken: string,
  payload: CloudSyncPayloadV1,
  existingFileId?: string | null
): Promise<string> {
  const bodyJson = JSON.stringify(payload);

  if (existingFileId) {
    const patchUrl = `${DRIVE_UPLOAD_URL}/${encodeURIComponent(existingFileId)}?uploadType=media`;
    const response = await fetch(patchUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: bodyJson,
    });

    if (response.ok) {
      const updated = (await response.json()) as { id?: string };
      return updated.id ?? existingFileId;
    }

    if (response.status !== 404) {
      throw new CloudSyncHttpError(
        response.status,
        `Drive update failed (${response.status})`
      );
    }
  }

  // Create new file inside appDataFolder via multipart upload
  const boundary = `helpmyself_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const metadata = JSON.stringify({
    name: CLOUD_BACKUP_FILENAME,
    parents: ['appDataFolder'],
  });
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${bodyJson}\r\n` +
    `--${boundary}--`;

  const createResponse = await fetch(`${DRIVE_UPLOAD_URL}?uploadType=multipart`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (!createResponse.ok) {
    throw new CloudSyncHttpError(
      createResponse.status,
      `Drive create failed (${createResponse.status})`
    );
  }

  const created = (await createResponse.json()) as { id?: string };
  if (!created.id) {
    throw new Error('Drive upload succeeded without returning a file ID.');
  }
  return created.id;
}

export async function deleteCloudBackupFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const url = `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}`;
  const response = await fetch(url, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 404) {
    return;
  }
  if (!response.ok) {
    throw new CloudSyncHttpError(
      response.status,
      `Drive delete failed (${response.status})`
    );
  }
}

export async function deleteAllCloudBackups(
  accessToken: string,
  knownFileId?: string | null
): Promise<void> {
  const query = encodeURIComponent(
    `name = '${CLOUD_BACKUP_FILENAME}' and trashed = false`
  );
  const url = `${DRIVE_FILES_URL}?spaces=appDataFolder&q=${query}&fields=files(id)&pageSize=20`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new CloudSyncHttpError(
      response.status,
      `Drive list failed (${response.status})`
    );
  }

  const data = (await response.json()) as {
    files?: { id?: string }[];
  };
  const ids = new Set<string>();
  if (knownFileId) {
    ids.add(knownFileId);
  }
  for (const file of data.files ?? []) {
    if (file.id) {
      ids.add(file.id);
    }
  }

  for (const id of ids) {
    await deleteCloudBackupFile(accessToken, id);
  }
}
