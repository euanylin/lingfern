# Application architecture

Lingfern is a learning and writing web application. The browser owns the active profile, practice snapshots, documents and installed resource state. The Worker serves static assets and mediates authenticated requests. [User guide](README.md) · [Local development](docs/development.md)

## Browser and offline storage

React renders the application and route-specific workspaces. IndexedDB stores profile-scoped records and immutable sync events. Practice uses stored content snapshots so a resumed session retains its questions and scoring rules. The Service Worker precaches the app shell and serves verified resources installed for offline use. Confirm that an update is compatible with open learning and writing tabs before activation. [Offline resources](README.md#readme-offline) · [Source recovery](docs/project-backups.md)

## Writing

[Writing](src/app/writing/Writing.tsx) coordinates the document rail, editor and Assistant. [Draft state](src/app/writing/useWriting.ts) serializes saves per document. It keeps the draft and its base revision together until the save commits or the writer recovers a copy. [Sync](src/data/writingSync.ts) reads the revision, queued events and remote base in one transaction. A local commit can succeed while an upload is deferred.

The draft editor and the paginated Word editor use the same workspace controls and distinct document representations. A revision check prevents local saves and AI proposals from silently replacing a different revision. Word saves keep the OOXML package alongside its Markdown projection. Export uses the representation appropriate for the selected format. [Writing](docs/writing.md) · [Word compatibility](docs/writing-docx.md)

## API and external services

The active profile supplies a shared model catalogue for Writing, Reading and Listening. An encrypted device-local vault holds provider keys. The Worker selects the provider protocol and sends context only when the user initiates the request. The browser validates AI grading results, and Writing previews proposed edits before applying accepted changes. Writing MCP connections are limited to configured endpoints and user-selected operations. [Provider configuration](docs/writing.md#ai-and-extensions) · [MCP sharing](docs/mcp-clients.md)

## Synchronization and deployment

GitHub sync belongs to a dedicated private repository. Batches are validated before application, and consent is bound to a profile and repository. Keep profile backups for local data outside the sync scope. The release procedure verifies the exact build and deployment before advancing the public site. [GitHub sync](README.md#readme-sync) · [Identity configuration](worker/identity-setup.md) · [Release procedure](docs/release-runbook.md)
