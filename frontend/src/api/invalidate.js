// Any todo change can affect list openCounts and tag counts, so refresh all three.
export const invalidateTodoData = (queryClient) =>
  Promise.all(
    ['todos', 'lists', 'tags'].map(key => queryClient.invalidateQueries({ queryKey: [key] })),
  );
