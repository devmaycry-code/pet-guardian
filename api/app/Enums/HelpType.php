<?php

namespace App\Enums;

/**
 * Kinds of help that never involve money.
 */
enum HelpType: string
{
    case FOOD = 'FOOD';
    case MEDICINE = 'MEDICINE';
    case TRANSPORT = 'TRANSPORT';
    case FOSTER = 'FOSTER';
    case LOST = 'LOST';
    case VET = 'VET';
    case OTHER = 'OTHER';
}
