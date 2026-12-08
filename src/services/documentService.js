import { invokeFunction } from './apiService.js';

import {
    validateDocumentInput,
    validateDocumentId,
    deserializeDocument,
} from '../shared/shared/document.js';

export const documentService = {
    async list() {
        const data = await invokeFunction('documents', {
            action: 'list',
        });

        return data.map(deserializeDocument);
    },

    async get(id) {
        const data = await invokeFunction('documents', {
            action: 'get',
            id: validateDocumentId(id),
        });

        return deserializeDocument(data);
    },

    async create(input) {
        const data = await invokeFunction('documents', {
            action: 'create',
            ...validateDocumentInput(input),
        });

        return deserializeDocument(data);
    },

    async update(id, input) {
        const data = await invokeFunction('documents', {
            action: 'update',
            id: validateDocumentId(id),
            ...validateDocumentInput(input),
        });

        return deserializeDocument(data);
    },

    async delete(id) {
        return invokeFunction('documents', {
            action: 'delete',
            id: validateDocumentId(id),
        });
    },
};