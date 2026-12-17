<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('daily_tracking_sequences', function (Blueprint $table): void {
            $table->date('sequence_date')->primary();
            $table->unsignedBigInteger('last_value')->default(0);
            $table->timestamp('updated_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('daily_tracking_sequences');
    }
};
