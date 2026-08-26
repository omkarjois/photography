import * as React from 'react';

export function getStrictContext(name = 'Context') {
  const Context = React.createContext(undefined);

  function useStrictContext() {
    const context = React.useContext(Context);
    if (context === undefined) {
      throw new Error(`useStrictContext must be used within a ${name}Provider`);
    }
    return context;
  }

  return [Context.Provider, useStrictContext];
}
