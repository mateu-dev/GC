#include "Graph.h"
#include <vector>


void Graph::RecalculateCollisions()
{
	int node_count = GetVertexCount();
	int collisions = 0;
	for (int i = 0; i < node_count; i++) {
		int color = GetColor(i);
		for (int n : GetNeighbors(i))
			if (color == GetColor(n))
				collisions++;
	}
	this->collisions = collisions / 2;
}

Graph::Graph(const int& vertex_count) : vertex_count(vertex_count), adjacency_matrix(new bool* [vertex_count])
{
	index_adjacency_list.resize(vertex_count);
	for (int i = 0; i < vertex_count; i++)
	{
		adjacency_matrix[i] = new bool[vertex_count] {false};
		index_adjacency_list[i].reserve(vertex_count);
	}

	colors.resize(vertex_count);
	color_adjacency.resize(vertex_count, std::vector<int>(vertex_count + 1, 0));
}

Graph::~Graph()
{
	for (int i = 0; i < vertex_count; i++)
		delete[] adjacency_matrix[i];
	delete[] adjacency_matrix;
}

void Graph::AddEdge(const int& from, const int& to)
{
	adjacency_matrix[from][to] = 1;
	adjacency_matrix[to][from] = 1;

	index_adjacency_list[from].push_back(to);
	index_adjacency_list[to].push_back(from);
}

bool Graph::ExistsEdge(const int& from, const int& to)
{
	return adjacency_matrix[from][to];
}

const std::vector<int>& Graph::GetNeighbors(const int& index)
{
	return index_adjacency_list[index];
}

const int Graph::GetColor(const int& index)
{
	return colors[index];
}

void Graph::SetColor(const int& index, const int& new_color)
{
	int old_color = GetColor(index);

	if (old_color == new_color) return;

	for (int neighbor : GetNeighbors(index)) {
		int neighbor_color = GetColor(neighbor);
		if (neighbor_color == old_color) --collisions;
		if (neighbor_color == new_color) ++collisions;

		++color_adjacency[neighbor][new_color];
		--color_adjacency[neighbor][old_color];
	}

	colors[index] = new_color;
}