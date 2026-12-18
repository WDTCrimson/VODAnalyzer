# VODAnalyzer

**A collaborative video review and tactical analysis workspace for competitive gaming coaches and players.**

VODAnalyzer brings gameplay recordings, timestamped feedback, tactical diagrams, player profiles and live coaching sessions into a single full-stack application. It supports VALORANT and League of Legends with game-specific assets and strategy workspaces.

The project addresses the engineering challenges of combining large media files, structured video annotations, asynchronous imports, external game data and real-time browser synchronization.

## Contents

- [Overview](#overview)
- [Review workflow](#review-workflow)
- [Features](#features)
- [System architecture](#system-architecture)
- [Media ingestion and processing](#media-ingestion-and-processing)
- [Timestamp and strategy model](#timestamp-and-strategy-model)
- [Real-time collaboration](#real-time-collaboration)
- [Game asset synchronization](#game-asset-synchronization)
- [Domain model](#domain-model)
- [Technology stack](#technology-stack)
- [Getting started](#getting-started)
- [Application endpoints](#application-endpoints)
- [Testing and code quality](#testing-and-code-quality)
- [Repository structure](#repository-structure)
- [Security and limitations](#security-and-limitations)

## Overview

A coaching session frequently requires switching between a video player, written notes, a tactical map and a separate communication tool. VODAnalyzer aims to consolidate these activities around a persistent review record.

Coaches can organize recordings by player and session, attach feedback to specific playback positions, and discuss tactical decisions using game-aware strategy diagrams. Students can participate in live reviews and access recordings associated with their coaching relationship.

The application is a human-led analysis platform. It does not claim to detect mistakes automatically, evaluate player skill through machine learning or perform live game telemetry capture.

## Review workflow

1. Create a player profile or review session.
2. Add a local video or a YouTube recording.
3. Select the appropriate game.
4. Review footage and record timestamped observations, notes and tags.
5. Attach annotations or save a tactical strategy diagram.
6. Share recordings with students or conduct a live review.
7. Return to the saved recording and feedback for subsequent coaching sessions.

## Features

| Area | Capabilities |
| --- | --- |
| Video library | Local upload, YouTube embed and queued YouTube import |
| Review timeline | Timestamp labels, notes, tags and color-coded observations |
| Annotations | Frame-associated annotation payloads |
| Strategy workspace | Game-specific 2D strategy renderers |
| Player management | Player profiles and coach notes |
| Coaching relationships | Coach/student accounts and VOD sharing |
| Review sessions | Persistent session records and membership |
| Live collaboration | Synchronized playback, drawing, cursor and chat events |
| Game data | Versioned VALORANT and League of Legends assets |
| Quality checks | Backend feature tests and frontend static checks |

## System architecture

```mermaid
flowchart TD
    C["Coach browser"] --> APP["Laravel application"]
    S["Student browser"] --> APP
    APP --> DB[("Relational database")]
    APP --> FS["Video and asset storage"]
    APP --> Q["Job queue"]
    Q --> IMPORT["YouTube import worker"]
    IMPORT --> TOOLS["yt-dlp / FFmpeg / ffprobe"]
    IMPORT --> FS
    APP --> EVENTS["Broadcast events"]
    EVENTS --> WS["Laravel Reverb"]
    WS --> C
    WS --> S
    SYNC["Asset sync commands"] --> SOURCES["External game data"]
    SYNC --> DB
```

Laravel provides authentication, routing, domain persistence, media orchestration and event broadcasting. Inertia connects server-rendered application state to React pages without requiring a separate frontend service.

The queue isolates potentially long-running video downloads from interactive requests. The real-time subsystem distributes review actions over WebSocket presence channels, while persistent annotations and sessions remain relational data.

## Media ingestion and processing

The VOD domain distinguishes the origin of a recording from its processing status.

### Source types

| Source | Behavior |
| --- | --- |
| Local file | Store the uploaded recording and attempt metadata and thumbnail extraction |
| YouTube embed | Normalize the video URL and retain its video ID without downloading the recording |
| YouTube download | Create a processing record and dispatch a background import job |

Local uploads accept MP4, MOV, WebM and MKV at the application validation layer. Actual playback compatibility depends on browser-supported containers and codecs.

YouTube URL handling accepts common link variants, validates the video identifier and preserves supported start-time information.

### Processing pipeline

```mermaid
flowchart LR
    U["Video submission"] --> V["Validate source and game"]
    V --> L["Local upload"]
    V --> E["YouTube embed"]
    V --> D["Queued download"]
    L --> M["Metadata / thumbnail"]
    D --> M
    M --> R["Ready"]
    E --> R
    D --> F["Failed"]
```

The background worker uses Symfony Process to invoke yt-dlp with an argument array, discovers the downloaded output and records its storage path and media metadata.

The media helper uses ffprobe to obtain duration, container and stream information, including codec, resolution and frame rate. FFmpeg attempts to produce a thumbnail at the one-second mark.

Missing metadata tools return empty metadata or no thumbnail. A missing downloader or unsuccessful import is represented as a failed VOD with an associated error.

The model defines pending, processing, ready and failed states. The import job uses processing, ready and failed transitions to represent the asynchronous download workflow.

The application does not provide a general-purpose transcoding farm or adaptive bitrate streaming.

## Timestamp and strategy model

A recording is more useful when feedback remains attached to the relevant moment rather than being stored in an unrelated document.

VODAnalyzer stores timestamped observations with a playback position, label, notes, tags and color. The review controller retrieves timestamps with their associated annotations, allowing the browser to reconstruct persisted feedback.

Annotations retain a type, optional frame time and structured payload. This makes review data independently editable without modifying the original video.

### Tactical diagrams

The strategy subsystem supports separate 2D renderers for League of Legends and VALORANT. Strategy payload validation checks the selected renderer against the recording's game.

For VALORANT, the backend additionally validates map asset references, agent and ability references, element collection shape and supported rotation increments. Game-specific records are loaded into the review page, rather than combining assets from unrelated games.

The feature test suite includes meter-based smoke and ground-effect footprint cases for VALORANT asset metadata.

The tactical editor is a planning and illustration tool, not a game engine or an automated tactical simulator.

## Real-time collaboration

A live coaching session combines an authenticated HTTP control path with WebSocket event delivery.

The owner or coach of the recording owner can initiate and end a session, control playback and send drawing or cursor updates. Authorized participants can exchange live chat messages.

```mermaid
sequenceDiagram
    participant C as Coach
    participant L as Laravel
    participant R as Reverb
    participant S as Student
    C->>L: Start live review
    L->>R: Session started
    R-->>S: Session event
    C->>L: Playback or drawing update
    L->>L: Authorize and validate
    L->>R: Broadcast event
    R-->>S: Apply remote update
    S->>L: Send chat message
    L->>R: Broadcast message
    R-->>C: Receive chat
```

### Event model

| Event | Data or purpose |
| --- | --- |
| LiveSessionStarted | VOD, session and coach identity |
| LiveSessionEnded | End notification for a VOD |
| PlaybackSync | Current time and playing state |
| DrawingStroke | Tool, points, color, width and stroke state |
| CursorMoved | Normalized cursor coordinates and sender |
| ChatMessageSent | Sender, message and timestamp |

The server checks recording access before allowing membership in the review presence channel. Presence metadata identifies the participant and role. Cursor coordinates are normalized to the zero-to-one range, and drawing requests are validated before broadcast.

Playback synchronization is based on transmitted position and play state; it is not a frame-accurate distributed media clock. Live drawing and chat broadcasts should also be distinguished from the separately persisted timestamp and annotation records.

## Game asset synchronization

Game data is imported into versioned records so review workspaces can load relevant visual assets and metadata.

| Game | Asset categories |
| --- | --- |
| League of Legends | Champions, abilities, summoner spells, items and maps |
| VALORANT | Agents, abilities and tactical maps |

The League integration uses Riot Data Dragon. The VALORANT integration has its own synchronization implementation and asset metadata model.

The review controller selects assets by game, category and latest stored version. Synchronization can be run through Artisan:

```sh
php artisan league:sync-assets
php artisan valorant:sync-assets
```

Optional examples:

```sh
php artisan league:sync-assets --locale=en_US
php artisan valorant:sync-assets --locale=en-US
```

The League command also accepts a specific Data Dragon version through the ddragon-version option.

External asset availability and correctness depend on the upstream services. The application does not own the game artwork or trademarks.

## Domain model

```mermaid
erDiagram
    USER ||--o{ VOD : owns
    USER ||--o{ PLAYER : manages
    USER ||--o{ REVIEW_SESSION : creates
    PLAYER o|--o{ VOD : associated_with
    REVIEW_SESSION o|--o{ VOD : groups
    VOD ||--o{ VOD_ASSET : contains
    VOD ||--o{ TIMESTAMP : records
    TIMESTAMP ||--o{ ANNOTATION : contains
    VOD ||--o{ VOD_SHARE : shared_via
    USER ||--o{ VOD_SHARE : receives
```

The diagram presents the primary review relationships, rather than every account or session-membership field.

| Model | Responsibility |
| --- | --- |
| User | Authentication and coaching relationship |
| Player | Player identity and coaching profile |
| ReviewSession | Review grouping and live session state |
| Vod | Source, game, processing state and media metadata |
| VodAsset | Stored recording assets |
| Timestamp | Playback-position feedback |
| Annotation | Structured visual or frame-specific feedback |
| VodShare | Recording-to-student association |
| GameAsset | Versioned external game resources |

## Technology stack

| Layer | Technology |
| --- | --- |
| Backend | PHP 8.3+, Laravel 13 |
| Frontend | React 19, TypeScript, Inertia 3 |
| Interface | Tailwind CSS 4, Radix UI |
| Build tooling | Vite 8 |
| Authentication | Laravel Fortify |
| Persistence | Eloquent and relational database |
| Asynchronous processing | Laravel queues |
| Real-time transport | Laravel Reverb, Echo, Pusher protocol client |
| Media utilities | yt-dlp, FFmpeg, ffprobe |
| Process management | Symfony Process |
| Game data | Riot Data Dragon and VALORANT asset synchronization |
| Testing and quality | Pest, Pint, ESLint, Prettier, TypeScript |

## Getting started

### Prerequisites

- PHP 8.3 or later and Composer.
- Node.js and npm compatible with Vite 8.
- A Laravel-supported relational database.
- FFmpeg and ffprobe for metadata and thumbnail functionality.
- yt-dlp for optional YouTube download imports.
- Sufficient disk space for local video files.

### Installation

```sh
git clone https://github.com/WDTCrimson/VODAnalyzer.git
cd VODAnalyzer
composer setup
```

The setup script installs dependencies, creates the local environment file, generates an application key, runs database migrations and builds frontend assets. If using SQLite, ensure the database file exists before migration.

Review the database, mail and broadcasting settings in the local environment file. Configure local Reverb credentials before enabling collaborative sessions.

### Media storage and game assets

```sh
php artisan storage:link
php artisan league:sync-assets
php artisan valorant:sync-assets
```

The storage link is only appropriate if it matches the configured storage layout. Before exposing stored media through a web server, review its authorization and visibility. The game synchronization commands need network access.

### Start development services

```sh
composer dev
```

The Composer development script launches the Laravel server, queue listener, Vite and Reverb together. Open the local server URL, complete the authentication and onboarding flow, then create a recording.

### Broadcasting configuration

The environment template includes these Reverb-related variables:

| Server configuration | Browser configuration |
| --- | --- |
| REVERB_APP_ID | VITE_REVERB_APP_KEY |
| REVERB_APP_KEY | VITE_REVERB_HOST |
| REVERB_APP_SECRET | VITE_REVERB_PORT |
| REVERB_HOST | VITE_REVERB_SCHEME |
| REVERB_PORT | |
| REVERB_SCHEME | |

Set BROADCAST_CONNECTION to the appropriate Reverb driver and configure QUEUE_CONNECTION for asynchronous imports. Keep server secrets out of frontend environment variables.

Large uploads also require compatible PHP, proxy and web server request limits. Long-running import workers require deployment-specific queue timeout and retry configuration.

## Application endpoints

The following are representative authenticated application routes.

| Method | Route | Responsibility |
| --- | --- | --- |
| GET | /vods | Recording library |
| POST | /vods | Create or import recording |
| GET | /vods/{vod} | Review workspace |
| DELETE | /vods/{vod} | Remove recording |
| POST | /vods/{vod}/share | Manage recording shares |
| POST | /vods/{vod}/timestamps | Create timestamp |
| POST | /vods/{vod}/annotations | Create annotation |
| POST | /vods/{vod}/strategy | Save strategy |
| GET | /players | Player management |
| GET | /sessions | Review sessions |
| POST | /vods/{vod}/live/start | Start collaboration |
| POST | /vods/{vod}/live/end | End collaboration |
| POST | /vods/{vod}/live/playback | Broadcast playback |
| POST | /vods/{vod}/live/drawing | Broadcast drawing |
| POST | /vods/{vod}/live/cursor | Broadcast cursor |
| POST | /vods/{vod}/live/chat | Broadcast chat |

Update and deletion routes for individual feedback records are defined in routes/web.php. Channel authorization is defined separately in routes/channels.php.

## Testing and code quality

```sh
composer ci:check
npm run build
```

Individual checks:

```sh
composer test
npm run lint:check
npm run format:check
npm run types:check
php artisan test --filter=VodWorkflowTest
```

The repository includes feature tests for:

- Local media record creation.
- YouTube embedding and URL normalization.
- Dispatching queued video imports.
- Invalid source and game validation.
- Game-specific asset selection and strategy payload constraints.
- Timestamp and annotation ownership.
- Unauthorized recording access and deletion.
- Removal of stored recording assets.
- Failure handling when yt-dlp is unavailable.
- Versioned game asset synchronization and VALORANT ability footprints.

The tests establish specific application expectations, not production-scale load capacity or complete real-time synchronization correctness.

## Repository structure

```text
app/
  Console/Commands/       Asset synchronization and provisioning
  Events/                 Live review broadcast events
  Http/Controllers/       Media, coaching and review workflows
  Jobs/                   Asynchronous YouTube ingestion
  Models/                 Relational review domain
  Support/
    League/               Data Dragon synchronization
    Valorant/             VALORANT asset synchronization
    Strategy/             Tactical payload validation
    Vod/                  Media metadata and URL handling
database/migrations/      Database schema
resources/js/
  components/             Shared interface and strategy components
  pages/vods/              Video library and review pages
  pages/players/           Player management
  pages/sessions/          Review sessions
routes/
  web.php                 Application endpoints
  channels.php            Broadcast authorization
tests/Feature/            Application and asset workflow tests
```

## Security and limitations

The project uses authenticated application routes, server-side request validation, relationship-based recording access checks and authorized presence channels.

Before production deployment, independently review media-serving authorization, share permissions, upload limits, storage capacity, worker isolation, WebSocket security and abuse controls. Route-level checks alone do not prove that every stored media URL is private.

Additional limitations:

- Media compatibility depends on the source encoding and browser.
- Network failures and upstream changes may interrupt imports or asset synchronization.
- Live playback events do not guarantee perfect synchronization across connections.
- Game assets and strategy metadata can become outdated as games change.
- The current platform supports two games; additional games require domain-specific asset and strategy integration.
- YouTube downloads should only be used where the operator has the necessary permission and complies with applicable platform terms.

VODAnalyzer is an independent personal software project. VALORANT, League of Legends and related game assets are owned by their respective rights holders. No affiliation with Riot Games is implied.
