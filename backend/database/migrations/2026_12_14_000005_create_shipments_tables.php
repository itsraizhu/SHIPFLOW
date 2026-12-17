<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shipments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('sender_id')->nullable()->constrained('senders')->restrictOnDelete();
            $table->foreignId('recipient_id')->nullable()->constrained('recipients')->restrictOnDelete();
            $table->foreignId('courier_id')->constrained('couriers')->restrictOnDelete();
            $table->foreignId('courier_service_id')->nullable()->constrained('courier_services')->restrictOnDelete();
            $table->string('tracking_number', 32)->nullable()->unique();
            $table->jsonb('sender_snapshot');
            $table->jsonb('recipient_snapshot');
            $table->string('recipient_name', 160);
            $table->string('recipient_phone', 40);
            $table->jsonb('service_snapshot');
            $table->decimal('weight', 10, 3);
            $table->string('package_type', 60);
            $table->jsonb('dimensions')->nullable();
            $table->decimal('shipping_cost', 12, 2)->nullable();
            $table->string('status', 32)->default('draft');
            $table->timestamp('issued_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('cancellation_reason', 500)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
            $table->index(['user_id', 'courier_id']);
            $table->index(['user_id', 'created_at']);
            $table->index(['user_id', 'recipient_name']);
            $table->index(['user_id', 'recipient_phone']);
        });

        Schema::create('shipment_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('shipment_id')->constrained('shipments')->cascadeOnDelete();
            $table->string('item_name', 200);
            $table->unsignedInteger('quantity');
            $table->timestamps();

            $table->index('shipment_id');
        });

        Schema::create('shipment_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('shipment_id')->constrained('shipments')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('from_status', 32)->nullable();
            $table->string('to_status', 32);
            $table->string('description', 500);
            $table->timestamp('created_at');

            $table->index(['shipment_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shipment_events');
        Schema::dropIfExists('shipment_items');
        Schema::dropIfExists('shipments');
    }
};
