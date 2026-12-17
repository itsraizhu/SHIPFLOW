<?php

namespace Tests\Feature\Api\V1;

use App\Enums\ShipmentStatus;
use App\Models\Courier;
use App\Models\Sender;
use App\Models\Shipment;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class TrackingConcurrencyTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        if (! Schema::hasTable('shipments')) {
            $this->artisan('migrate');
        }

        // Committed truncation so child OS worker processes see clean PostgreSQL state.
        DB::statement('TRUNCATE TABLE users, daily_tracking_sequences RESTART IDENTITY CASCADE');
    }

    protected function tearDown(): void
    {
        if (Schema::hasTable('shipments')) {
            DB::statement('TRUNCATE TABLE users, daily_tracking_sequences RESTART IDENTITY CASCADE');
        }

        parent::tearDown();
    }

    /**
     * @return list<Shipment>
     */
    private function createCommittedDrafts(int $count): array
    {
        $user = User::factory()->create();
        $sender = Sender::query()->create([
            'user_id' => $user->id,
            'name' => 'Concurrency Hub',
            'phone' => '081200009999',
            'address' => 'Jl. Industri No. 1',
            'province' => 'Jawa Barat',
            'city' => 'Bandung',
            'district' => 'Cicendo',
            'postal_code' => '40171',
            'is_default' => true,
        ]);

        $courier = Courier::query()->create([
            'user_id' => $user->id,
            'name' => 'Internal Dispatch',
            'code' => 'INT',
            'is_active' => true,
        ]);

        $drafts = [];
        for ($i = 1; $i <= $count; $i++) {
            $draft = Shipment::query()->create([
                'user_id' => $user->id,
                'sender_id' => $sender->id,
                'courier_id' => $courier->id,
                'sender_snapshot' => $sender->toSnapshot(),
                'recipient_snapshot' => [
                    'name' => "Customer {$i}",
                    'phone' => '08130000'.str_pad((string) $i, 4, '0', STR_PAD_LEFT),
                    'address' => "Jl. Tujuan No. {$i}",
                    'province' => 'DKI Jakarta',
                    'city' => 'Jakarta Selatan',
                    'district' => 'Tebet',
                    'postal_code' => '12810',
                ],
                'recipient_name' => "Customer {$i}",
                'recipient_phone' => '08130000'.str_pad((string) $i, 4, '0', STR_PAD_LEFT),
                'service_snapshot' => ['courier_id' => $courier->id, 'courier_name' => 'Internal Dispatch', 'courier_code' => 'INT'],
                'weight' => 1.0,
                'package_type' => 'box',
                'status' => ShipmentStatus::Draft,
            ]);
            $drafts[] = $draft;
        }

        return $drafts;
    }

    public function test_parallel_processes_issuing_distinct_drafts_never_produce_duplicate_tracking_numbers(): void
    {
        $drafts = $this->createCommittedDrafts(12);
        $workerScript = base_path('tests/Support/issue_shipment_worker.php');

        $processes = [];
        foreach ($drafts as $draft) {
            $process = new Process(
                [PHP_BINARY, $workerScript, (string) $draft->id],
                base_path(),
                [
                    'APP_ENV' => 'testing',
                    'DB_CONNECTION' => 'pgsql',
                    'DB_HOST' => '127.0.0.1',
                    'DB_PORT' => '5432',
                    'DB_DATABASE' => 'shipflow_test',
                    'DB_USERNAME' => 'postgres',
                    'DB_PASSWORD' => 'postgres',
                ],
            );
            $process->start();
            $processes[] = $process;
        }

        $trackingNumbers = [];
        foreach ($processes as $process) {
            $process->wait();
            $this->assertSame(
                0,
                $process->getExitCode(),
                'Concurrent worker failed: '.$process->getErrorOutput(),
            );
            $trackingNumbers[] = trim($process->getOutput());
        }

        $this->assertCount(12, $trackingNumbers);
        $this->assertCount(12, array_unique($trackingNumbers), 'Duplicate tracking numbers detected!');

        sort($trackingNumbers);
        $today = now()->format('Ymd');
        for ($i = 1; $i <= 12; $i++) {
            $expected = sprintf('SF-%s-%05d', $today, $i);
            $this->assertSame($expected, $trackingNumbers[$i - 1]);
        }
    }

    public function test_parallel_processes_racing_on_same_draft_issue_only_once_and_consume_one_sequence(): void
    {
        [$draft] = $this->createCommittedDrafts(1);
        $workerScript = base_path('tests/Support/issue_shipment_worker.php');

        $processes = [];
        for ($i = 0; $i < 4; $i++) {
            $process = new Process(
                [PHP_BINARY, $workerScript, (string) $draft->id],
                base_path(),
                [
                    'APP_ENV' => 'testing',
                    'DB_CONNECTION' => 'pgsql',
                    'DB_HOST' => '127.0.0.1',
                    'DB_PORT' => '5432',
                    'DB_DATABASE' => 'shipflow_test',
                    'DB_USERNAME' => 'postgres',
                    'DB_PASSWORD' => 'postgres',
                ],
            );
            $process->start();
            $processes[] = $process;
        }

        $successCount = 0;
        $failureCount = 0;
        foreach ($processes as $process) {
            $process->wait();
            if ($process->getExitCode() === 0) {
                $successCount++;
            } else {
                $failureCount++;
            }
        }

        $this->assertSame(1, $successCount);
        $this->assertSame(3, $failureCount);
        $this->assertSame(1, (int) DB::table('daily_tracking_sequences')->value('last_value'));
    }
}
