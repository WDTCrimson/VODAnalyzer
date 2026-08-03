<?php

namespace App\Console\Commands;

use App\Support\Valorant\ValorantAssetSync;
use Illuminate\Console\Command;

class SyncValorantAssets extends Command
{
    protected $signature = 'valorant:sync-assets {--locale=en-US : Locale for asset names}';

    protected $description = 'Sync Valorant agents, abilities, and tactical maps into game_assets';

    public function handle(ValorantAssetSync $sync): int
    {
        $this->info('Syncing Valorant agents, abilities, and tactical maps…');
        $counts = $sync->sync((string) $this->option('locale'));

        $this->table(['Version', 'Agents', 'Abilities', 'Maps'], [[
            $counts['version'],
            $counts['agents'],
            $counts['abilities'],
            $counts['maps'],
        ]]);

        return self::SUCCESS;
    }
}
