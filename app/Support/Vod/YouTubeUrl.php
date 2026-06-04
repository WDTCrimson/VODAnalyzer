<?php

namespace App\Support\Vod;

use Illuminate\Support\Str;

class YouTubeUrl
{
    public static function normalize(string $url): string
    {
        $url = trim($url);

        if ($url !== '' && ! preg_match('~^https?://~i', $url)) {
            $url = 'https://'.$url;
        }

        return $url;
    }

    public static function videoId(string $url): ?string
    {
        $url = self::normalize($url);
        $host = parse_url($url, PHP_URL_HOST);
        $path = parse_url($url, PHP_URL_PATH) ?: '';
        parse_str(parse_url($url, PHP_URL_QUERY) ?: '', $query);

        if (isset($query['v']) && is_string($query['v']) && self::looksLikeVideoId($query['v'])) {
            return $query['v'];
        }

        if ($host && Str::contains($host, 'youtu.be')) {
            $candidate = explode('/', trim($path, '/'))[0] ?? null;

            return $candidate && self::looksLikeVideoId($candidate) ? $candidate : null;
        }

        if (preg_match('~/(?:embed|shorts|live|v)/([^/?#]+)~', $path, $matches) && self::looksLikeVideoId($matches[1])) {
            return $matches[1];
        }

        return null;
    }

    public static function timestampSeconds(string $url): ?float
    {
        $url = self::normalize($url);
        parse_str(parse_url($url, PHP_URL_QUERY) ?: '', $query);
        parse_str(parse_url($url, PHP_URL_FRAGMENT) ?: '', $fragment);

        $value = $query['t'] ?? $query['start'] ?? $fragment['t'] ?? null;

        return is_string($value) ? self::parseTimestamp($value) : null;
    }

    public static function embedUrl(string $videoId, ?float $startSeconds = null): string
    {
        return "https://www.youtube.com/embed/{$videoId}?".http_build_query([
            'enablejsapi' => 1,
            'controls' => 0,
            'modestbranding' => 1,
            'rel' => 0,
            'playsinline' => 1,
            'start' => $startSeconds !== null && $startSeconds > 0 ? (int) floor($startSeconds) : null,
        ]);
    }

    private static function looksLikeVideoId(string $value): bool
    {
        return preg_match('/^[A-Za-z0-9_-]{11}$/', $value) === 1;
    }

    private static function parseTimestamp(string $timestamp): ?float
    {
        $timestamp = trim($timestamp);

        if (is_numeric(rtrim($timestamp, 's'))) {
            return (float) rtrim($timestamp, 's');
        }

        if (str_contains($timestamp, ':')) {
            $parts = array_map('floatval', explode(':', $timestamp));

            return match (count($parts)) {
                2 => $parts[0] * 60 + $parts[1],
                3 => $parts[0] * 3600 + $parts[1] * 60 + $parts[2],
                default => null,
            };
        }

        if (preg_match('/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/', $timestamp, $matches)) {
            $hours = (int) ($matches[1] ?? 0);
            $minutes = (int) ($matches[2] ?? 0);
            $seconds = (int) ($matches[3] ?? 0);

            if ($hours > 0 || $minutes > 0 || $seconds > 0) {
                return $hours * 3600 + $minutes * 60 + $seconds;
            }
        }

        return null;
    }
}
