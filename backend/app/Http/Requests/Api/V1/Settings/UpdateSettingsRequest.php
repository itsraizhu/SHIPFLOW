<?php

namespace App\Http\Requests\Api\V1\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'default_paper_size' => ['sometimes', 'required', 'string', Rule::in(['100x150mm', 'A4'])],
            'theme' => ['sometimes', 'required', 'string', Rule::in(['light', 'dark', 'system'])],
            'locale' => ['sometimes', 'required', 'string', Rule::in(['en', 'id'])],
        ];
    }
}
