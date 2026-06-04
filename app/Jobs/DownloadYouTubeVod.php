<?php

namespace App\Jobs;

use App\Models\Vod;
use App\Models\VodAsset;
use App\Support\Vod\MediaMetadata;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\Finder\Finder;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;

class DownloadYouTubeVod implements ShouldQueue
{
    use Queueable;

    public int $timeout = 7200;

    public function __construct(public int $vodId) {}

    public function handle(MediaMetadata $metadata): void
    {
        $vod = Vod::findOrFail($this->vodId);
        $ytDlp = (new ExecutableFinder)->find('yt-dlp');

        if (! $ytDlp) {
            $vod->update([
                'status' => Vod::STATUS_FAILED,
                'metadata' => array_merge($vod->metadata ?? [], ['import_error' => 'yt-dlp binary was not found.']),
            ]);

            return;
        }

        $directory = 'vods/'.$vod->user_id.'/'.$vod->id.'/youtube';
        Storage::disk('local')->makeDirectory($directory);
        $outputTemplate = Storage::disk('local')->path($directory.'/source.%(ext)s');

        $process = new Process([
            $ytDlp,
            '--no-playlist',
            '--merge-output-format',
            'mp4',
            '-f',
            'bestvideo[height<=1080][fps<=60][ext=mp4]+bestaudio[ext=m4a]/best[height<=1080][ext=mp4]/best',
            '-o',
            $outputTemplate,
            $vod->external_url,
        ]);
        $process->setTimeout($this->timeout);
        $process->run();

        if (! $process->isSuccessful()) {
            $vod->update([
                'status' => Vod::STATUS_FAILED,
                'metadata' => array_merge($vod->metadata ?? [], ['import_error' => trim($process->getErrorOutput()) ?: 'yt-dlp failed.']),
            ]);

            return;
        }

        $downloadedPath = $this->findDownloadedFile($directory);

        if (! $downloadedPath) {
            $vod->update([
                'status' => Vod::STATUS_FAILED,
                'metadata' => array_merge($vod->metadata ?? [], ['import_error' => 'yt-dlp finished but no output file was found.']),
            ]);

            return;
        }

        $absolutePath = Storage::disk('local')->path($downloadedPath);
        $probe = $metadata->probe($absolutePath);
        $thumbnailPath = $metadata->createThumbnail($absolutePath, 'vods/'.$vod->user_id.'/'.$vod->id.'/thumbnail.jpg');

        $vod->update([
            'status' => Vod::STATUS_READY,
            'storage_path' => $downloadedPath,
            'thumbnail_path' => $thumbnailPath,
            'mime_type' => 'video/mp4',
            'duration_seconds' => $metadata->durationFromProbe($probe),
            'metadata' => array_merge($vod->metadata ?? [], ['probe' => $probe]),
            'imported_at' => now(),
        ]);

        VodAsset::create([
            'vod_id' => $vod->id,
            'kind' => 'source',
            'path' => $downloadedPath,
            'mime_type' => 'video/mp4',
            'size_bytes' => Storage::disk('local')->size($downloadedPath),
            'metadata' => ['source' => 'youtube_download'],
        ]);
    }

    private function findDownloadedFile(string $directory): ?string
    {
        $absoluteDirectory = Storage::disk('local')->path($directory);

        if (! is_dir($absoluteDirectory)) {
            return null;
        }

        $finder = new Finder;
        $finder->files()->in($absoluteDirectory)->name('/^source\.(mp4|mkv|webm|mov)$/i');

        foreach ($finder as $file) {
            return $directory.'/'.$file->getFilename();
        }

        return null;
    }
}
