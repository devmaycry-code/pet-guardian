<?php

namespace App\Enums;

enum PetLetterEvent: string
{
    case VACCINE = 'VACCINE';
    case TREATMENT_COMPLETED = 'TREATMENT_COMPLETED';
    case ADOPTED = 'ADOPTED';
    case MEMORIAL = 'MEMORIAL';

    public static function fromTimelineType(string $type): ?self
    {
        return match (TimelinePostType::tryFrom($type)) {
            TimelinePostType::VACCINE => self::VACCINE,
            TimelinePostType::TREATMENT_COMPLETED => self::TREATMENT_COMPLETED,
            default => null,
        };
    }

    public static function fromPetStatus(?PetStatus $status): ?self
    {
        return match ($status) {
            PetStatus::ADOPTED => self::ADOPTED,
            PetStatus::MEMORIAL => self::MEMORIAL,
            default => null,
        };
    }

    public function title(): string
    {
        return match ($this) {
            self::VACCINE => 'Hoje tomei minha vacina',
            self::TREATMENT_COMPLETED => 'Terminei meu tratamento',
            self::ADOPTED => 'Encontrei um lar',
            self::MEMORIAL => 'Obrigado por caminhar comigo',
        };
    }

    public function content(string $petName): string
    {
        return match ($this) {
            self::VACCINE => "Oi, aqui é {$petName}. Hoje tomei minha vacina e agora estou com mais proteção. Obrigado por acompanhar a minha história.",
            self::TREATMENT_COMPLETED => "Oi, aqui é {$petName}. Meu tratamento chegou ao fim. Obrigado por acompanhar cada etapa desse cuidado.",
            self::ADOPTED => "Oi, aqui é {$petName}. Tenho uma novidade: fui para um lar. Obrigado por fazer parte do caminho até aqui.",
            self::MEMORIAL => "A jornada de {$petName} chegou ao fim. A história continua guardada aqui, com carinho. Obrigado por ter estado por perto.",
        };
    }
}
