export const documentTree = {
  id: 'my-documents',
  name: 'My documents',
  type: 'folder',
  children: [
    {
      id: 'writing',
      name: 'Writing',
      type: 'folder',
      children: [
        {
          id: 'morning-pages',
          name: 'Morning pages',
          type: 'document',
          title: 'Morning pages',
          content: 'A quiet place to begin.\n\nWrite down what is on your mind before the day gets busy.',
        },
        {
          id: 'story-ideas',
          name: 'Story ideas',
          type: 'document',
          title: 'Story ideas',
          content: 'A lighthouse keeper finds letters addressed to someone who has not been born yet.',
        },
      ],
    },
    {
      id: 'projects',
      name: 'Projects',
      type: 'folder',
      children: [
        {
          id: 'garden-plan',
          name: 'Garden plan',
          type: 'document',
          title: 'Garden plan',
          content: '## Spring\n\n- Prepare the raised beds\n- Plant herbs near the kitchen',
        },
      ],
    },
    {
      id: 'personal',
      name: 'Personal',
      type: 'folder',
      children: [
        {
          id: 'reading-list',
          name: 'Reading list',
          type: 'document',
          title: 'Reading list',
          content: 'Books to return to, recommendations from friends, and a few unexpected finds.',
        },
      ],
    },
  ],
};

export function findDocumentById(node, id) {
  if (!node) return null;
  if (node.type === 'document' && node.id === id) return node;

  for (const child of node.children ?? []) {
    const document = findDocumentById(child, id);
    if (document) return document;
  }

  return null;
}
