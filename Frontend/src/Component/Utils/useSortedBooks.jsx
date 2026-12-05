import { useMemo, useState } from "react";

export default function useSortedBooks(books) {
  const [sortBy, setSortBy] = useState("");

  const sortedBooks = useMemo(() => {
    const result = [...books];

    if (sortBy === "price-low") {
      result.sort((first, second) => Number(first.price || 0) - Number(second.price || 0));
    } else if (sortBy === "price-high") {
      result.sort((first, second) => Number(second.price || 0) - Number(first.price || 0));
    } else if (sortBy === "newest") {
      result.sort((first, second) => {
        const firstDate = new Date(first.createdAt).getTime();
        const secondDate = new Date(second.createdAt).getTime();
        return (Number.isFinite(secondDate) ? secondDate : 0) -
          (Number.isFinite(firstDate) ? firstDate : 0);
      });
    }

    return result;
  }, [books, sortBy]);

  return { sortedBooks, sortBy, setSortBy };
}
