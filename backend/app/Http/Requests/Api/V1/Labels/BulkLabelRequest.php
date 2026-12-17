<?php

namespace App\Http\Requests\Api\V1\Labels;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BulkLabelRequest extends FormRequest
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
            'shipment_ids' => ['required', 'array', 'min:1', 'max:50'],
            'shipment_ids.*' => ['required', 'integer', 'distinct'],
            'paper_size' => ['sometimes', 'string', Rule::in(['100x150mm', 'A4'])],
            'copies' => ['sometimes', 'integer', 'min:1', 'max:10'],
            'log_action' => ['sometimes', 'string', Rule::in(['none', 'bulk_pdf_download', 'bulk_browser_print'])],
            'locale' => ['sometimes', 'string', Rule::in(['en', 'id'])],
        ];
    }
}
