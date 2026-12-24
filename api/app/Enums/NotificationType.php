<?php

namespace App\Enums;

enum NotificationType: string
{
    /** Somebody commented on an update of a pet the person takes care of. */
    case COMMENT = 'comment';
    /** Somebody else commented on an update the person also commented on. */
    case DISCUSSION = 'discussion';
    case LIKE = 'like';
    case FOLLOW = 'follow';
    case PET_UPDATE = 'pet_update';
    case HELP_OFFER = 'help_offer';
    /** New messages in the conversation opened by an offer of help. */
    case MESSAGE = 'message';
}
