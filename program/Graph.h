#pragma once

#include <fstream>
#include <string>
#include <vector>
#include <cstdlib>

#include "lib/json.hpp"

struct Node
{
	int color{0};
	Node() = default;

	nlohmann::json Serialize()
	{
		nlohmann::json json;
		json["color"] = color;
		return json;
	}
};

class Graph
{
protected:
	int node_count;

	Node *nodes;
	bool **adjacency_matrix;

	std::vector<std::vector<int>> index_adjacency_list;
	std::vector<std::vector<Node *>> node_adjacency_list;

	bool IsInRange(const int &index) { return index >= 0 && index < node_count; }

public:
	Graph(const int &node_count);
	virtual ~Graph();

	int GetNodeCount() const { return node_count; }

	void AddEdge(const int &from, const int &to);
	bool ExistsEdge(const int &from, const int &to);

	const std::vector<int> &GetNeighborIndexes(const int &index);

	Node *GetNode(const int &index);
	void SetNode(const int &index, const Node &node);
	const std::vector<Node *> &GetNeighborNodes(const int &index);

	void Export(const char *filename, const bool export_as_js = false);
	void ExportAndView();
};

inline Graph::Graph(const int &node_count) : node_count(node_count), adjacency_matrix(new bool *[node_count])
{

	index_adjacency_list.resize(node_count);
	for (int i = 0; i < node_count; i++)
	{
		adjacency_matrix[i] = new bool[node_count]{false};
		index_adjacency_list[i].reserve(node_count);
	}

	nodes = new Node[node_count]{};
	node_adjacency_list.resize(node_count);
	for (int i = 0; i < node_count; i++)
	{
		node_adjacency_list[i].reserve(node_count);
	}
}

inline Graph::~Graph()
{
	for (int i = 0; i < node_count; i++)
		delete[] adjacency_matrix[i];
	delete[] adjacency_matrix;
	delete[] nodes;
}

void Graph::AddEdge(const int &from, const int &to)
{
	if (!IsInRange(from) || !IsInRange(to))
		return;

	adjacency_matrix[from][to] = 1;
	adjacency_matrix[to][from] = 1;

	index_adjacency_list[from].push_back(to);
	index_adjacency_list[to].push_back(from);

	node_adjacency_list[from].push_back(GetNode(to));
	node_adjacency_list[to].push_back(GetNode(from));
}

bool Graph::ExistsEdge(const int &from, const int &to)
{
	if (!IsInRange(from) || !IsInRange(to))
		return false;

	return adjacency_matrix[from][to];
}

const std::vector<int> &Graph::GetNeighborIndexes(const int &index)
{
	if (!IsInRange(index))
		throw "Index out of range";
	return index_adjacency_list[index];
}

Node *Graph::GetNode(const int &index)
{

	if (index < 0 || index >= node_count)
		return nullptr;
	return &nodes[index];
}

void Graph::SetNode(const int &index, const Node &node)
{

	if (!IsInRange(index))
		return;
	nodes[index] = node;
}

const std::vector<Node *> &Graph::GetNeighborNodes(const int &index)
{
	if (!IsInRange(index))
		throw "Index out of range";
	return node_adjacency_list[index];
}

void Graph::Export(const char *filename, const bool export_as_js)
{
	nlohmann::json data;

	data["node_count"] = node_count;

	data["nodes"] = nlohmann::json::object();
	for (int i = 0; i < node_count; ++i)
	{
		Node *node = GetNode(i);
		if (node)
			data["nodes"][std::to_string(i)] = node->Serialize();
		else
			data["nodes"][std::to_string(i)] = nullptr;
	}

	data["edges"] = nlohmann::json::object();
	for (int i = 0; i < node_count; ++i)
	{
		auto neighbors = GetNeighborIndexes(i);
		nlohmann::json jneighbors = nlohmann::json::array();
		for (int n : neighbors)
			jneighbors.push_back(n);

		data["edges"][std::to_string(i)] = jneighbors;
	}

	std::ofstream ofs(filename);
	if (ofs.is_open())
	{
		if (export_as_js)
			ofs << "window.GRAPH_DANodeA = ";
		ofs << data.dump();
		if (export_as_js)
			ofs << ";";
		ofs.close();
	}
}

inline void Graph::ExportAndView()
{
	const char *filename = "./export/export.js";
	Export(filename, true);
	system("start ./export/view_graph.html");
}
