<?php

namespace App\Http\Requests\Auth;

use Illuminate\Support\Str;

/** Accounts keep the e-mail in lowercase; phones often capitalize the first letter. */
trait LowercasesEmail
{
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => Str::lower($this->input('email'))]);
        }
    }
}
