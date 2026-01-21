import { Resource } from "sst";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, GetCommand, QueryCommand, UpdateCommand, DeleteCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

/**
 * Put an item into a DynamoDB table
 */
export async function putItem(tableName, item) {
    await docClient.send(new PutCommand({
        TableName: tableName,
        Item: item
    }));
    return item;
}

/**
 * Get an item from a DynamoDB table by key
 */
export async function getItem(tableName, key) {
    const result = await docClient.send(new GetCommand({
        TableName: tableName,
        Key: key
    }));
    return result.Item;
}

/**
 * Query items from a DynamoDB table
 */
export async function queryItems(tableName, keyCondition, expressionValues, options = {}) {
    const result = await docClient.send(new QueryCommand({
        TableName: tableName,
        KeyConditionExpression: keyCondition,
        ExpressionAttributeValues: expressionValues,
        ScanIndexForward: options.sortAscending ?? true,
        Limit: options.limit
    }));
    return result.Items || [];
}

/**
 * Update an item in a DynamoDB table
 */
export async function updateItem(tableName, key, updateExpression, expressionValues, expressionNames = null) {
    const params = {
        TableName: tableName,
        Key: key,
        UpdateExpression: updateExpression,
        ExpressionAttributeValues: expressionValues,
        ReturnValues: "ALL_NEW"
    };

    if (expressionNames) {
        params.ExpressionAttributeNames = expressionNames;
    }

    const result = await docClient.send(new UpdateCommand(params));
    return result.Attributes;
}

/**
 * Delete an item from a DynamoDB table
 */
export async function deleteItem(tableName, key) {
    await docClient.send(new DeleteCommand({
        TableName: tableName,
        Key: key
    }));
}

/**
 * Scan a DynamoDB table with optional filter
 */
export async function scanTable(tableName, filterExpression = null, expressionValues = null, expressionNames = null, projectionExpression = null) {
    const params = {
        TableName: tableName
    };

    if (filterExpression) {
        params.FilterExpression = filterExpression;
    }

    if (expressionValues) {
        params.ExpressionAttributeValues = expressionValues;
    }

    if (expressionNames) {
        params.ExpressionAttributeNames = expressionNames;
    }

    if (projectionExpression) {
        params.ProjectionExpression = projectionExpression;
    }

    const result = await docClient.send(new ScanCommand(params));
    return result.Items || [];
}

/**
 * Get the Builds table name from SST Resource
 */
export function getBuildsTableName() {
    return Resource.Builds.name;
}

/**
 * Get the DailyStats table name from SST Resource
 */
export function getStatsTableName() {
    return Resource.DailyStats.name;
}

export { docClient, client };
