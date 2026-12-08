import { supabase } from '../lib/supabase.js';

export async function invokeFunction(name, body) {
    const {
        data: { session },
        error: authError,
    } = await supabase.auth.getSession();

    if (authError || !session) {
        throw new Error('Authentication required');
    }

    const { data, error } = await supabase.functions.invoke(
        name,
        {
            body,
            headers: {
                Authorization: `Bearer ${session.access_token}`,
            },
        }
    );

    if (error) {
        let message = error.message;

        if (error.context instanceof Response) {
            try {
                const response = await error.context.json();
                message = response.error || message;
            } catch {
                // Preserve the original error message.
            }
        }

        throw new Error(message);
    }

    if (!data?.success) {
        throw new Error(
            data?.error || 'Invalid backend response'
        );
    }

    return data.data;
}