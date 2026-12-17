<?php

namespace App\Http\Requests\Api\V1\Printing;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePrintLogRequest extends FormRequest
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
            'shipment_id' => ['required', 'integer'],
            'copies' => ['sometimes', 'integer', 'min:1', 'max:20'],
            'paper_size' => ['required', 'string', Rule::in(['100x150mm', 'A4'])],
            'print_method' => [
                'required',
                'string',
                Rule::in(['browser_print_dialog', 'pdf_download', 'bulk_pdf_download', 'bulk_browser_print']),
            ],
            'result' => [
                'required',
                'string',
                Rule::in(['print_dialog_requested', 'pdf_downloaded', 'user_confirmed_printed']),
            ],
        ];
    }
}
