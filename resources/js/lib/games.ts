import type { SupportedGame } from '@/types';

export const supportedGames: SupportedGame[] = [
    'league_of_legends',
    'valorant',
];

export const gameLabels: Record<SupportedGame, string> = {
    league_of_legends: 'League of Legends',
    valorant: 'Valorant',
};

export function getGameLabel(game: SupportedGame): string {
    return gameLabels[game];
}
