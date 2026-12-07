# Application architecture

Lingfern is a learning and writing web application. The browser owns the active profile, practice snapshots, documents and installed resource state. The Worker serves static assets and mediates authenticated requests. [User guide](README.md) · [Local development](docs/development.md)

## Browser and offline storage

React renders the application and route-specific workspaces. IndexedDB stores profile-scoped records and immutable sync events. Practice uses stored content snapshots so a resumed session retains its questions and scoring rules. The Service Worker precaches the app shell and serves verified resources installed for offline use. Confirm that an update is compatible with open learning and writing tabs before activation. [Offline resources](README.md#readme-offline) · [Source recovery](docs/project-backups.md)

## Writing

[Writing](src/app/writing/Writing.tsx) coordinates the document rail, editor and Assistant. [Draft state](src/app/writing/useWriting.ts) serializes saves per document. It keeps the draft and its base revision together until the save commits or the writer recovers a copy. [Writing sync](src/data/writingSync.ts) records a saved revision and its parent links in the sync queue. Incoming revisions advance a local copy only when the local revision agrees with its recorded sync base. A local commit can succeed while an upload is deferred.

The workspace uses Tiptap for Markdown drafts and a lazy-loaded paginated editor for Word. [Writing storage](src/data/writing.ts) commits the current revision and any checkpoint in one IndexedDB transaction. Word saves keep the OOXML package alongside the Markdown projection. [Package validation](src/app/writing/nativeWordPackage.ts) checks native editor output and retains untouched parts. [Format conversion](src/app/writing/formats.ts) uses the package for Word exports and the current text for draft exports. [Writing](docs/writing.md) · [Word compatibility](docs/writing-docx.md)

## API and external services

The active profile supplies a shared model catalogue for Writing, Reading and Listening. [The device-local vault](src/data/aiVault.ts) stores encrypted keys. [Worker routes](worker/writing.ts) select the provider protocol. The browser validates grading results and stages Writing edits for preview. Accepting an AI proposal checks the source revisions in the same transaction that saves the affected documents. The outbound Writing MCP adapter uses a Worker allowlist, and the inbound MCP service exposes explicitly shared learning snapshots. [Provider configuration](docs/writing.md#ai-and-extensions) · [MCP sharing](docs/mcp-clients.md)

## Synchronization and deployment

GitHub sync belongs to a dedicated private repository. Batches are validated before application, and consent is bound to a profile and repository. Keep profile backups for local data outside the sync scope. The release procedure verifies the exact build and deployment before advancing the public site. [GitHub sync](README.md#readme-sync) · [Identity configuration](worker/identity-setup.md) · [Release procedure](docs/release-runbook.md)
