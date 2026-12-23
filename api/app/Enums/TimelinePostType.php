<?php

namespace App\Enums;

enum TimelinePostType: string
{
    case UPDATE = 'UPDATE';
    case MILESTONE = 'milestone';
    case VACCINE = 'vaccine';
    case TREATMENT_COMPLETED = 'treatment_completed';
}
