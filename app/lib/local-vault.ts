import type { ResumeRecord } from "./workspace-types";

const DB_NAME = "pathway-candidate-vault";
const STORE_NAME = "resumes";
const VERSION = 1;
type StoredResume = ResumeRecord & { blob: Blob };

function openDatabase() {
	return new Promise<IDBDatabase>((resolve, reject) => {
		if (typeof indexedDB === "undefined") {
			reject(new Error("Private browser storage is unavailable in this browser."));
			return;
		}
		const request = indexedDB.open(DB_NAME, VERSION);
		request.onupgradeneeded = () => {
			if (!request.result.objectStoreNames.contains(STORE_NAME)) {
				request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
			}
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? new Error("Could not open browser storage."));
	});
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
	const db = await openDatabase();
	return new Promise<T>((resolve, reject) => {
		const transaction = db.transaction(STORE_NAME, mode);
		const request = run(transaction.objectStore(STORE_NAME));
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? new Error("Browser storage request failed."));
		transaction.oncomplete = () => db.close();
		transaction.onerror = () => {
			db.close();
			reject(transaction.error ?? new Error("Browser storage transaction failed."));
		};
	});
}

export async function listLocalResumes(): Promise<ResumeRecord[]> {
	const records = await withStore<StoredResume[]>("readonly", (store) => store.getAll());
	return records
		.map(({ blob: _blob, ...record }) => ({ ...record, storage: "device" as const }))
		.sort((a, b) => Number(b.isBase) - Number(a.isBase) || b.createdAt.localeCompare(a.createdAt));
}

export async function saveLocalResume(file: File, isBase: boolean): Promise<ResumeRecord> {
	const records = await withStore<StoredResume[]>("readonly", (store) => store.getAll());
	const now = new Date().toISOString();
	const id = crypto.randomUUID();
	const base = Boolean(isBase || records.length === 0);
	const updated = records.map((record) => ({ ...record, isBase: base ? false : record.isBase }));
	for (const record of updated) await withStore<IDBValidKey>("readwrite", (store) => store.put(record));
	const stored: StoredResume = {
		id,
		label: file.name,
		mimeType: file.type,
		fileSizeBytes: file.size,
		createdAt: now,
		isBase: base,
		storage: "device",
		blob: file,
	};
	await withStore<IDBValidKey>("readwrite", (store) => store.put(stored));
	const { blob: _blob, ...record } = stored;
	return record;
}

export async function getLocalResume(id: string): Promise<File | null> {
	const record = await withStore<StoredResume | undefined>("readonly", (store) => store.get(id));
	if (!record) return null;
	return new File([record.blob], record.label, { type: record.mimeType, lastModified: Date.parse(record.createdAt) });
}

export async function setLocalBaseResume(id: string) {
	const records = await withStore<StoredResume[]>("readonly", (store) => store.getAll());
	for (const record of records) {
		await withStore<IDBValidKey>("readwrite", (store) =>
			store.put({ ...record, isBase: record.id === id }),
		);
	}
}

export async function deleteLocalResume(id: string) {
	await withStore<undefined>("readwrite", (store) => store.delete(id));
}
