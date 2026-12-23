<?php

namespace App\Services\Fraud;

use App\Models\Organization;
use App\Models\TemporaryHome;

class FraudScreeningService
{
    public const BLOCKED_MESSAGE = 'O responsavel por este perfil ainda nao esta habilitado a receber apoio.';

    public function canCollectFunds(int $trustScore): bool
    {
        return $trustScore >= 30;
    }

    public function canReceiveSupport(Organization|TemporaryHome|null $responsible): bool
    {
        return $responsible !== null && $this->canCollectFunds((int) $responsible->trust_score);
    }
}
