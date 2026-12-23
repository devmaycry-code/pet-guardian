<?php

namespace App\Services\Payments;

class PaymentSimulation
{
    public static function enabled(): bool
    {
        return (bool) config('services.payments.simulation_enabled')
            && app()->environment(['local', 'development', 'testing']);
    }
}
