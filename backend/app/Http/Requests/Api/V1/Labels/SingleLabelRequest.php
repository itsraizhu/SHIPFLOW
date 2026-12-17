<?php

namespace App\Http\Requests\Api\V1\Labels;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SingleLabelRequest extends FormRequest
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
            'paper_size' => ['sometimes', 'string', Rule::in(['100x150mm', 'A4'])],
            'copies' => ['sometimes', 'integer', 'min:1', 'max:20'],
            'disposition' => ['sometimes', 'string', Rule::in(['attachment', 'inline'])],
            'locale' => ['sometimes', 'string', Rule::in(['en', 'id'])],
            'log_action' => ['sometimes', 'string', Rule::in(['none', 'pdf_download'])],
        ];
    }
}
