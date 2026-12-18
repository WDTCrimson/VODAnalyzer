# VODAnalyzer

A full-stack video review workspace for competitive gaming coaches and players. It brings recorded gameplay, timestamped feedback, player management, and collaborative review into one application.

## Features

- VOD library with sharing, strategy notes, and duration management.
- Timestamped feedback and editable annotations.
- Player profiles, coaching notes, student accounts, and review sessions.
- Live review endpoints for synchronized playback, drawings, cursors, and chat.
- Authenticated, verified-user review workflows.

## Architecture

Laravel handles routing, persistence, authentication, and review operations. Inertia connects the backend to a React and TypeScript frontend. Laravel Reverb and Echo provide the real-time communication stack.

| Layer | Technology |
| --- | --- |
| Backend | PHP 8.3+, Laravel 13 |
| Frontend | React 19, TypeScript, Inertia 3 |
| Styling | Tailwind CSS 4, Radix UI |
| Real-time | Laravel Reverb, Echo |
| Authentication | Laravel Fortify |
| Tooling | Vite, Pest, ESLint, Prettier, Pint |

## Local development

Requires PHP 8.3+, Composer, Node.js and npm. Configure your local database in the generated environment file.

```sh
composer setup
composer dev
```

The development command starts the application server, queue listener, Vite and Reverb. Review the environment configuration for database and broadcasting settings before testing collaborative features.

## Quality checks

```sh
composer ci:check
npm run build
```

The CI check combines frontend linting, formatting, TypeScript checking and backend tests.

## Project structure

- `app/`: application logic and controllers.
- `routes/`: authenticated review, player and collaboration endpoints.
- `resources/`: React frontend and styles.
- `database/`: database migrations and supporting code.
- `tests/`: automated tests.

## Status

Personal software project under development. The documented review workflows are represented in the application routes; production readiness and deployment security are not asserted.
