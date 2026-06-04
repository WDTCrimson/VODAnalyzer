<?php

namespace App\Support\Vod;

use Illuminate\Support\Facades\Storage;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;

class MediaMetadata
{
    public function probe(string $absolutePath): array
    {
        $ffprobe = (new ExecutableFinder)->find('ffprobe');

        if (! $ffprobe || ! is_file($absolutePath)) {
            return [];
        }

        $process = new Process([
            $ffprobe,
            '-v',
            'error',
            '-show_entries',
            'format=duration,size,format_name:stream=codec_type,codec_name,width,height,avg_frame_rate',
            '-of',
            'json',
            $absolutePath,
        ]);
        $process->setTimeout(30);
        $process->run();

        if (! $process->isSuccessful()) {
            return [];
        }

        $data = json_decode($process->getOutput(), true);

        return is_array($data) ? $data : [];
    }

    public function durationFromProbe(array $probe): ?float
    {
        $duration = $probe['format']['duration'] ?? null;

        return is_numeric($duration) ? (float) $duration : null;
    }

    public function createThumbnail(string $absoluteInputPath, string $relativeOutputPath): ?string
    {
        $ffmpeg = (new ExecutableFinder)->find('ffmpeg');

        if (! $ffmpeg || ! is_file($absoluteInputPath)) {
            return null;
        }

        $absoluteOutputPath = Storage::disk('local')->path($relativeOutputPath);
        $directory = dirname($absoluteOutputPath);

        if (! is_dir($directory)) {
            mkdir($directory, 0775, true);
        }

        $process = new Process([
            $ffmpeg,
            '-y',
            '-ss',
            '00:00:01',
            '-i',
            $absoluteInputPath,
            '-frames:v',
            '1',
            '-vf',
            'scale=640:-1',
            $absoluteOutputPath,
        ]);
        $process->setTimeout(30);
        $process->run();

        return $process->isSuccessful() && is_file($absoluteOutputPath) ? $relativeOutputPath : null;
    }
}
