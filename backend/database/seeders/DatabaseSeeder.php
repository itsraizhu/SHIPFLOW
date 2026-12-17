<?php

namespace Database\Seeders;

use App\Models\Courier;
use App\Models\CourierService;
use App\Models\Recipient;
use App\Models\Sender;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $operator = User::query()->updateOrCreate(
            ['email' => 'operator@shipflow.local'],
            [
                'name' => 'SHIPFLOW Operator',
                'password' => 'Password123!',
            ],
        );

        Setting::query()->updateOrCreate(
            ['user_id' => $operator->id, 'key' => 'default_paper_size'],
            ['value' => '100x150mm'],
        );

        Setting::query()->updateOrCreate(
            ['user_id' => $operator->id, 'key' => 'theme'],
            ['value' => 'light'],
        );

        Sender::query()->updateOrCreate(
            ['user_id' => $operator->id, 'name' => 'Nusantara Parcel Desk'],
            [
                'phone' => '081234560101',
                'address' => 'Jl. Braga No. 42, Gudang B',
                'province' => 'Jawa Barat',
                'city' => 'Kota Bandung',
                'district' => 'Sumur Bandung',
                'subdistrict' => 'Braga',
                'postal_code' => '40111',
                'is_default' => true,
            ],
        );

        Recipient::query()->updateOrCreate(
            ['user_id' => $operator->id, 'phone' => '081355500201'],
            [
                'name' => 'Rina Kartika',
                'address' => 'Jl. Diponegoro No. 18',
                'province' => 'DKI Jakarta',
                'city' => 'Jakarta Pusat',
                'district' => 'Menteng',
                'subdistrict' => 'Menteng',
                'postal_code' => '10310',
            ],
        );

        Recipient::query()->updateOrCreate(
            ['user_id' => $operator->id, 'phone' => '081355500202'],
            [
                'name' => 'Budi Santoso',
                'address' => 'Jl. Pemuda No. 95',
                'province' => 'Jawa Timur',
                'city' => 'Kota Surabaya',
                'district' => 'Genteng',
                'subdistrict' => 'Embong Kaliasin',
                'postal_code' => '60271',
            ],
        );

        $internalFleet = Courier::query()->updateOrCreate(
            ['user_id' => $operator->id, 'code' => 'INT'],
            ['name' => 'Internal Dispatch', 'is_active' => true],
        );

        CourierService::query()->updateOrCreate(
            ['courier_id' => $internalFleet->id, 'code' => 'STD'],
            ['name' => 'Standard Delivery', 'is_active' => true],
        );

        CourierService::query()->updateOrCreate(
            ['courier_id' => $internalFleet->id, 'code' => 'SMD'],
            ['name' => 'Same Day Dispatch', 'is_active' => true],
        );

        $regionalExpress = Courier::query()->updateOrCreate(
            ['user_id' => $operator->id, 'code' => 'REX'],
            ['name' => 'Regional Express (Label Only)', 'is_active' => true],
        );

        CourierService::query()->updateOrCreate(
            ['courier_id' => $regionalExpress->id, 'code' => 'REG'],
            ['name' => 'Regular Parcel', 'is_active' => true],
        );

        CourierService::query()->updateOrCreate(
            ['courier_id' => $regionalExpress->id, 'code' => 'CRG'],
            ['name' => 'Heavy Cargo', 'is_active' => true],
        );
    }
}
