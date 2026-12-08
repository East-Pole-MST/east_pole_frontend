
import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { loadEnv } from 'vite';

const env = loadEnv('development', process.cwd(), 'VITE_');

const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;

function makeClient() {
    return createClient(url, key, {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
        },
    });
}

test('Full-stack document integration', async ({ page }) => {
    const emailA = process.env.TEST_USER_EMAIL;
    const passwordA = process.env.TEST_USER_PASSWORD;
    const emailB = process.env.TEST_USER_B_EMAIL;
    const passwordB = process.env.TEST_USER_B_PASSWORD;

    if (!url || !key || !emailA || !passwordA ||
        !emailB || !passwordB) {
        throw new Error('Missing test configuration');
    }

    const title = `Integration Test ${Date.now()}`;

    const owner = makeClient();
    const other = makeClient();

    let documentId;

    try {
        // Authenticate User A for database verification.
        const ownerLogin = await owner.auth.signInWithPassword({
            email: emailA,
            password: passwordA,
        });

        expect(ownerLogin.error).toBeNull();

        // Log in through the frontend.
        await page.goto('/integration-test');

        await page.getByLabel('Email').fill(emailA);
        await page.getByLabel('Password').fill(passwordA);

        await page.getByRole('button', {
            name: 'Sign in',
            exact: true,
        }).click();

        await expect(
            page.getByRole('button', { name: 'Sign out' })
        ).toBeVisible();

        // CREATE
        await page.getByLabel('Document title').fill(title);

        await page.getByLabel('Document content')
            .fill('Original content');

        await page.getByRole('button', {
            name: 'Create',
            exact: true,
        }).click();

        await expect(
            page.getByText('Document created successfully')
        ).toBeVisible();

        const idText = await page
            .getByTestId('selected-id')
            .textContent();

        documentId = idText.replace('Document ID: ', '').trim();

        // READ and persistence
        await page.reload();

        await page.getByRole('button', {
            name: `Open ${title}`,
            exact: true,
        }).click();

        await expect(
            page.getByLabel('Document content')
        ).toHaveValue('Original content');

        // UPDATE
        await page.getByLabel('Document content')
            .fill('Updated content');

        await page.getByRole('button', {
            name: 'Update',
            exact: true,
        }).click();

        await expect(
            page.getByText('Document updated successfully')
        ).toBeVisible();

        // Verify actual database persistence.
        const stored = await owner
            .from('documents')
            .select('*')
            .eq('id', documentId)
            .single();

        expect(stored.error).toBeNull();
        expect(stored.data.content).toBe('Updated content');

        // Verify frontend validation.
        await page.getByLabel('Document title').fill('   ');

        await page.getByRole('button', {
            name: 'Create',
            exact: true,
        }).click();

        await expect(
            page.getByRole('alert')
        ).toContainText('Title must contain');

        // Verify backend validation.
        const invalid = await owner.functions.invoke(
            'documents',
            {
                body: {
                    action: 'create',
                    title: '',
                    content: '',
                },
            }
        );

        expect(invalid.error?.context?.status).toBe(400);

        // Authenticate User B.
        const otherLogin = await other.auth.signInWithPassword({
            email: emailB,
            password: passwordB,
        });

        expect(otherLogin.error).toBeNull();

        // Verify unauthorized Edge Function access.
        const unauthorized = await other.functions.invoke(
            'documents',
            {
                body: {
                    action: 'get',
                    id: documentId,
                },
            }
        );

        expect(unauthorized.error?.context?.status).toBe(404);

        const unauthorizedUpdate = await other.functions.invoke(
            'documents',
            {
                body: {
                    action: 'update',
                    id: documentId,
                    title,
                    content: 'Unauthorized change',
                },
            }
        );

        expect(
            unauthorizedUpdate.error?.context?.status
        ).toBe(404);

        const unauthorizedDelete = await other.functions.invoke(
            'documents',
            {
                body: {
                    action: 'delete',
                    id: documentId,
                },
            }
        );

        expect(
            unauthorizedDelete.error?.context?.status
        ).toBe(404);

        // Verify RLS independently of the Edge Function.
        const hidden = await other
            .from('documents')
            .select('*')
            .eq('id', documentId);

        expect(hidden.error).toBeNull();
        expect(hidden.data).toEqual([]);

        const blockedUpdate = await other
            .from('documents')
            .update({ content: 'Unauthorized change' })
            .eq('id', documentId)
            .select();

        expect(blockedUpdate.error).toBeNull();
        expect(blockedUpdate.data).toEqual([]);

        const blockedDelete = await other
            .from('documents')
            .delete()
            .eq('id', documentId)
            .select();

        expect(blockedDelete.error).toBeNull();
        expect(blockedDelete.data).toEqual([]);

        const forgedInsert = await other
            .from('documents')
            .insert({
                user_id: ownerLogin.data.user.id,
                title: 'Unauthorized document',
                content: '',
            });

        expect(forgedInsert.error).not.toBeNull();

        // Confirm the owner record was not modified.
        const unchanged = await owner
            .from('documents')
            .select('*')
            .eq('id', documentId)
            .single();

        expect(unchanged.error).toBeNull();
        expect(unchanged.data.content).toBe('Updated content');

        // DELETE through the frontend.
        await page.getByRole('button', {
            name: 'Delete',
            exact: true,
        }).click();

        await expect(
            page.getByText('Document deleted successfully')
        ).toBeVisible();

        // Confirm deletion from PostgreSQL.
        const deleted = await owner
            .from('documents')
            .select('*')
            .eq('id', documentId);

        expect(deleted.error).toBeNull();
        expect(deleted.data).toEqual([]);

        await page.reload();

        await expect(
            page.getByRole('button', { name: 'Sign out' })
        ).toBeVisible();

        await expect(
            page.getByText('Loading...', { exact: true })
        ).toHaveCount(0);

        await expect(
            page.getByRole('button', {
                name: `Open ${title}`,
                exact: true,
            })
        ).toHaveCount(0);

    } finally {
        // Clean up the test document if a test failed.
        if (documentId) {
            await owner
                .from('documents')
                .delete()
                .eq('id', documentId);
        }

        await owner.auth.signOut({ scope: 'local' });
        await other.auth.signOut({ scope: 'local' });
    }
});
