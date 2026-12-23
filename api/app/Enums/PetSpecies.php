<?php

namespace App\Enums;

enum PetSpecies: string
{
    case DOG = 'dog';
    case CAT = 'cat';
    case RABBIT = 'rabbit';
    case BIRD = 'bird';
    case RODENT = 'rodent';
    case HORSE = 'horse';
    case REPTILE = 'reptile';
    case FISH = 'fish';
    case FARM = 'farm';
    case OTHER = 'other';
}
