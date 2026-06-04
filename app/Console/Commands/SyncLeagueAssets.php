<?php

namespace App\Console\Commands;

use App\Support\League\DataDragonSync;
use Illuminate\Console\Command;
use Symfony\Component\Console\Helper\ProgressBar;

class SyncLeagueAssets extends Command
{
    protected $signature = 'league:sync-assets
                            {--ddragon-version= : Specific Data Dragon version to sync}
                            {--locale=en_US : Locale for asset names}';

    protected $description = 'Sync League of Legends static assets from Riot Data Dragon';

    public function handle(DataDragonSync $sync): int
    {
        $version = $this->option('ddragon-version');
        $locale = $this->option('locale');

        $this->info('Fetching Data Dragon version info…');

        $counts = $sync->sync(
            version: $version,
            locale: $locale,
            onProgress: function (string $label, int $current, int $total) {
                static $bar = null;

                if ($bar === null || $bar->getMaxSteps() !== $total) {
                    if ($bar !== null) {
                        $bar->finish();
                        $this->newLine();
                    }
                    $this->info($label);
                    $bar = $this->output->createProgressBar($total);
                    $bar->start();
                }

                $bar->setProgress($current);

                if ($current === $total) {
                    $bar->finish();
                    $this->newLine();
                    $bar = null;
                }
            }
        );

        $this->newLine();
        $this->info(sprintf(
            'Synced League assets for %s:',
            $counts['version'],
        ));
        $this->table(
            ['Type', 'Count'],
            [
                ['Champions', $counts['champions']],
                ['Abilities', $counts['abilities']],
                ['Summoner Spells', $counts['summoner_spells']],
                ['Items', $counts['items']],
                ['Maps', $counts['maps']],
            ]
        );

        return self::SUCCESS;
    }
}
