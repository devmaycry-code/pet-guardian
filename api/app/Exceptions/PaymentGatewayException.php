<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;
use Throwable;

class PaymentGatewayException extends RuntimeException
{
    private function __construct(string $message, private readonly int $status, ?Throwable $previous = null)
    {
        parent::__construct($message, 0, $previous);
    }

    public static function notConfigured(): self
    {
        return new self('O pagamento de apoios nao esta disponivel no momento.', 503);
    }

    public static function failed(?Throwable $previous = null): self
    {
        return new self('O provedor de pagamento nao respondeu como esperado. Nada foi alterado; tente novamente.', 502, $previous);
    }

    public function render(): JsonResponse
    {
        return response()->json([
            'type' => 'about:blank',
            'title' => 'Payment gateway error',
            'status' => $this->status,
            'detail' => $this->getMessage(),
            'errors' => ['payment' => [$this->getMessage()]],
        ], $this->status);
    }
}
