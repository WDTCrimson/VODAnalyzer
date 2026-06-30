<?php

use App\Http\Controllers\AnnotationController;
use App\Http\Controllers\LiveReviewController;
use App\Http\Controllers\OnboardingController;
use App\Http\Controllers\PlayerController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\ReviewSessionController;
use App\Http\Controllers\StudentController;
use App\Http\Controllers\TimestampController;
use App\Http\Controllers\VodController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('onboarding', [OnboardingController::class, 'show'])->name('onboarding');
    Route::post('onboarding', [OnboardingController::class, 'store'])->name('onboarding.store');

    Route::get('dashboard', [VodController::class, 'index'])->name('dashboard');
    Route::get('vods', [VodController::class, 'index'])->name('vods.index');
    Route::post('vods', [VodController::class, 'store'])->name('vods.store');
    Route::post('vods/{vod}/share', [VodController::class, 'share'])->name('vods.share');
    Route::post('vods/{vod}/strategy', [VodController::class, 'storeStrategy'])->name('vods.strategy.store');
    Route::patch('vods/{vod}/duration', [VodController::class, 'updateDuration'])->name('vods.duration.update');
    Route::delete('vods/{vod}', [VodController::class, 'destroy'])->name('vods.destroy');
    Route::get('vods/{vod}', [ReviewController::class, 'show'])->name('vods.show');

    Route::get('players', [PlayerController::class, 'index'])->name('players.index');
    Route::post('players', [PlayerController::class, 'store'])->name('players.store');
    Route::get('players/{player}', [PlayerController::class, 'show'])->name('players.show');
    Route::patch('players/{player}', [PlayerController::class, 'update'])->name('players.update');
    Route::post('players/{player}/coach-notes', [PlayerController::class, 'storeCoachNote'])->name('players.coach-notes.store');
    Route::post('students', [StudentController::class, 'store'])->name('students.store');
    Route::post('students/{student}/password', [StudentController::class, 'resetPassword'])->name('students.password.reset');
    Route::delete('students/{student}', [StudentController::class, 'destroy'])->name('students.destroy');
    Route::get('sessions', [ReviewSessionController::class, 'index'])->name('sessions.index');
    Route::post('review-sessions', [ReviewSessionController::class, 'store'])->name('review-sessions.store');

    Route::post('vods/{vod}/timestamps', [TimestampController::class, 'store'])->name('vods.timestamps.store');
    Route::patch('vods/{vod}/timestamps/{timestamp}', [TimestampController::class, 'update'])->name('vods.timestamps.update');
    Route::delete('vods/{vod}/timestamps/{timestamp}', [TimestampController::class, 'destroy'])->name('vods.timestamps.destroy');

    Route::post('vods/{vod}/annotations', [AnnotationController::class, 'store'])->name('vods.annotations.store');
    Route::patch('vods/{vod}/annotations/{annotation}', [AnnotationController::class, 'update'])->name('vods.annotations.update');
    Route::delete('vods/{vod}/annotations/{annotation}', [AnnotationController::class, 'destroy'])->name('vods.annotations.destroy');

    // Live review session
    Route::post('vods/{vod}/live/start', [LiveReviewController::class, 'start'])->name('vods.live.start');
    Route::post('vods/{vod}/live/end', [LiveReviewController::class, 'end'])->name('vods.live.end');
    Route::post('vods/{vod}/live/playback', [LiveReviewController::class, 'syncPlayback'])->name('vods.live.playback');
    Route::post('vods/{vod}/live/drawing', [LiveReviewController::class, 'syncDrawing'])->name('vods.live.drawing');
    Route::post('vods/{vod}/live/cursor', [LiveReviewController::class, 'syncCursor'])->name('vods.live.cursor');
    Route::post('vods/{vod}/live/chat', [LiveReviewController::class, 'chat'])->name('vods.live.chat');
});

require __DIR__.'/settings.php';
