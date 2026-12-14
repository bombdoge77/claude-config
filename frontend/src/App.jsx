import AddTodo from './components/AddTodo';
import FilterBar from './components/FilterBar';
import Sidebar from './components/Sidebar';
import TodoList from './components/TodoList';

export default function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">tasks<span>.</span></h1>
        <hr className="app-rule" />
      </header>
      <div className="app-layout">
        <aside className="app-sidebar">
          <Sidebar />
        </aside>
        <main className="app-main">
          <FilterBar />
          <AddTodo />
          <TodoList />
        </main>
      </div>
    </div>
  );
}
