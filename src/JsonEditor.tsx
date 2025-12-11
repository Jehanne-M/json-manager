import React, { useState } from 'react';
import {
  Button,
  TextareaAutosize,
  Box,
  Typography,
  TextField,
  IconButton
} from '@mui/material';
import { open } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';

import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';

// Define JsonEntry component outside JsonEditor to avoid Hooks Rule violation
interface JsonEntryProps {
  entryKey: string;
  entryValue: any;
  indent?: number;
  onUpdateEntry: (oldKey: string, newKey: string, newValue: any) => void;
  onDeleteEntry: (keyToDelete: string) => void;
  onAddArrayItem: (key: string, newItem: string) => void;
  onDeleteArrayItem: (key: string, index: number) => void;
  onUpdateArrayItem: (key: string, index: number, newValue: string) => void;
}

const JsonEntry: React.FC<JsonEntryProps> = React.memo(
  ({
    entryKey,
    entryValue,
    indent = 0,
    onUpdateEntry,
    onDeleteEntry,
    onAddArrayItem,
    onDeleteArrayItem,
    onUpdateArrayItem
  }) => {
    const isArray = Array.isArray(entryValue);
    const isObject =
      typeof entryValue === 'object' && entryValue !== null && !isArray;
    const paddingLeft = indent * 20; // Indent by 20px per level

    const [currentKey, setCurrentKey] = useState(entryKey);
    const [currentValue, setCurrentValue] = useState(
      isArray || isObject
        ? JSON.stringify(entryValue, null, 2)
        : String(entryValue)
    );
    const [newArrayItem, setNewArrayItem] = useState('');

    // Only allow key editing for top-level or directly nested object keys
    const canEditKey = indent === 0 || (indent > 0 && isObject);

    const commitChanges = () => {
      try {
        const parsedValue = JSON.parse(currentValue);
        onUpdateEntry(entryKey, currentKey, parsedValue);
      } catch (e) {
        onUpdateEntry(entryKey, currentKey, currentValue);
      }
    };

    const handleValueChange = (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      setCurrentValue(e.target.value);
    };

    const handleKeyChange = (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      setCurrentKey(e.target.value);
    };

    return (
      <Box
        key={entryKey}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          mb: 1,
          pl: `${paddingLeft}px`
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
          {canEditKey ? (
            <TextField
              variant='outlined'
              size='small'
              value={currentKey}
              onChange={handleKeyChange}
              onBlur={commitChanges}
              sx={{
                width: '150px',
                mr: 1,
                '& .MuiOutlinedInput-input': { py: '8.5px', px: '14px' }
              }}
            />
          ) : (
            <Typography
              variant='body1'
              sx={{ width: '150px', mr: 1, fontWeight: 'bold' }}
            >
              {entryKey}
            </Typography>
          )}
          <Typography variant='body1' sx={{ mr: 1 }}>
            :
          </Typography>
          {!isArray && !isObject && (
            <TextField
              variant='outlined'
              size='small'
              value={currentValue}
              onChange={handleValueChange}
              onBlur={commitChanges}
              sx={{
                flexGrow: 1,
                mr: 1,
                '& .MuiOutlinedInput-input': { py: '8.5px', px: '14px' }
              }}
            />
          )}
          <IconButton onClick={() => onDeleteEntry(entryKey)} color='error'>
            <DeleteIcon />
          </IconButton>
        </Box>
        {isArray && (
          <Box sx={{ ml: 2 }}>
            {entryValue.map((item: any, index: number) => (
              <Box
                key={index}
                sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}
              >
                <TextField
                  variant='outlined'
                  size='small'
                  value={
                    typeof item === 'object'
                      ? JSON.stringify(item, null, 2)
                      : String(item)
                  }
                  onChange={(e) =>
                    onUpdateArrayItem(entryKey, index, e.target.value)
                  }
                  onBlur={(e) =>
                    onUpdateArrayItem(entryKey, index, e.target.value)
                  }
                  sx={{
                    flexGrow: 1,
                    mr: 1,
                    '& .MuiOutlinedInput-input': { py: '8.5px', px: '14px' }
                  }}
                />
                <IconButton
                  onClick={() => onDeleteArrayItem(entryKey, index)}
                  color='error'
                >
                  <DeleteIcon />
                </IconButton>
              </Box>
            ))}
            <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
              <TextField
                variant='outlined'
                size='small'
                placeholder='Add new array item'
                value={newArrayItem}
                onChange={(e) => setNewArrayItem(e.target.value)}
                sx={{
                  flexGrow: 1,
                  mr: 1,
                  '& .MuiOutlinedInput-input': { py: '8.5px', px: '14px' }
                }}
              />
              <Button
                variant='outlined'
                onClick={() => {
                  onAddArrayItem(entryKey, newArrayItem);
                  setNewArrayItem('');
                }}
                startIcon={<AddIcon />}
              >
                Add Item
              </Button>
            </Box>
          </Box>
        )}
        {isObject && (
          <Box sx={{ ml: 2 }}>
            {Object.entries(entryValue).map(([nestedKey, nestedValue]) => (
              <JsonEntry
                key={nestedKey}
                entryKey={nestedKey}
                entryValue={nestedValue}
                indent={indent + 1}
                onUpdateEntry={onUpdateEntry}
                onDeleteEntry={onDeleteEntry}
                onAddArrayItem={onAddArrayItem}
                onDeleteArrayItem={onDeleteArrayItem}
                onUpdateArrayItem={onUpdateArrayItem}
              />
            ))}
          </Box>
        )}
      </Box>
    );
  }
);

const JsonEditor: React.FC = () => {
  const [jsonContent, setJsonContent] = useState<string>('');
  const [filePath, setFilePath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editableJson, setEditableJson] = useState<Record<string, any>>({});

  const parseAndSetJson = (content: string) => {
    try {
      const parsed = JSON.parse(content);
      setEditableJson(parsed);
      setError(null);
    } catch (err: any) {
      setError(
        'Invalid JSON: ' +
          err.message +
          '. Content: ' +
          content.substring(0, 100)
      );
      setEditableJson({}); // Clear editable JSON if invalid
    }
  };

  const handleOpenFile = async () => {
    try {
      const selectedPath = await open({
        multiple: false,
        write: true,
        filters: [
          {
            name: 'JSON Files',
            extensions: ['json']
          }
        ]
      });
      console.log('Dialog returned path:', selectedPath);
      if (selectedPath && typeof selectedPath === 'string') {
        setFilePath(selectedPath);
        const content = await readTextFile(selectedPath); // Read content first
        console.log(
          'File content read:',
          content ? content.substring(0, 100) : '(empty or null content)'
        ); // Log first 100 chars
        setJsonContent(content); // Keep original content in textarea for raw view
        setError(null);
        parseAndSetJson(content); // Now parse the content
      } else {
        setFilePath(null);
        setJsonContent('');
        setEditableJson({});
      }
    } catch (err: any) {
      setError(
        'Error opening or reading file: ' + err.message + '. Path: ' + filePath
      );
      console.error('handleOpenFile error:', err, 'Path:', filePath);
      setEditableJson({}); // Ensure JSON is cleared on error
    }
  };

  const handleSaveFile = async () => {
    console.log('Saving to path:', filePath);
    if (!filePath) {
      setError('No file is open to save.');
      return;
    }
    try {
      // Ensure we save the currently edited JSON, not just the textarea content
      const contentToSave = JSON.stringify(editableJson, null, 2);
      await writeTextFile(filePath, contentToSave); // Save editable content
      setJsonContent(contentToSave); // Update textarea for display consistency
      setError(null);
      alert('File saved successfully!');
    } catch (err: any) {
      setError('Error saving file: ' + err.message);
      console.error('Error saving file:', err);
    }
  };

  const updateJsonContentFromEditable = (updatedJson: Record<string, any>) => {
    try {
      const newJsonString = JSON.stringify(updatedJson, null, 2);
      setJsonContent(newJsonString);
      setEditableJson(updatedJson);
      setError(null);
    } catch (err: any) {
      setError(
        'Error updating JSON: ' +
          err.message +
          '. Content: ' +
          JSON.stringify(updatedJson).substring(0, 100)
      );
    }
  };

  const handleDeleteEntry = (keyToDelete: string) => {
    const updatedJson = { ...editableJson };
    delete updatedJson[keyToDelete];
    updateJsonContentFromEditable(updatedJson);
  };

  const handleAddEntry = (newKey: string, newValue: string) => {
    if (newKey.trim() === '') {
      setError('Key cannot be empty.');
      return;
    }
    if (editableJson.hasOwnProperty(newKey)) {
      setError('Key already exists.');
      return;
    }
    try {
      // Attempt to parse value as JSON, otherwise treat as string
      const parsedValue = JSON.parse(newValue);
      const updatedJson = { ...editableJson, [newKey]: parsedValue };
      updateJsonContentFromEditable(updatedJson);
    } catch (e) {
      const updatedJson = { ...editableJson, [newKey]: newValue };
      updateJsonContentFromEditable(updatedJson);
    }
  };

  const handleUpdateEntry = (key: string, newKey: string, newValue: any) => {
    const updatedJson = { ...editableJson };
    if (key !== newKey) {
      // If key changed, delete old key and add new one
      delete updatedJson[key];
      updatedJson[newKey] = newValue;
    } else {
      updatedJson[key] = newValue;
    }
    updateJsonContentFromEditable(updatedJson);
  };

  const handleAddArrayItem = (key: string, newItem: string) => {
    const updatedJson = { ...editableJson };
    if (Array.isArray(updatedJson[key])) {
      try {
        const parsedItem = JSON.parse(newItem);
        updatedJson[key] = [...updatedJson[key], parsedItem];
      } catch (e) {
        updatedJson[key] = [...updatedJson[key], newItem];
      }
      updateJsonContentFromEditable(updatedJson);
    }
  };

  const handleDeleteArrayItem = (key: string, index: number) => {
    const updatedJson = { ...editableJson };
    if (Array.isArray(updatedJson[key])) {
      updatedJson[key] = updatedJson[key].filter(
        (_: any, i: number) => i !== index
      );
      updateJsonContentFromEditable(updatedJson);
    }
  };

  const handleUpdateArrayItem = (
    key: string,
    index: number,
    newValue: string
  ) => {
    const updatedJson = { ...editableJson };
    if (Array.isArray(updatedJson[key])) {
      try {
        const parsedValue = JSON.parse(newValue);
        updatedJson[key][index] = parsedValue;
      } catch (e) {
        updatedJson[key][index] = newValue;
      }
      updateJsonContentFromEditable(updatedJson);
    }
  };

  const [newEntryKey, setNewEntryKey] = useState('');
  const [newEntryValue, setNewEntryValue] = useState('');

  return (
    <Box sx={{ p: 2 }}>
      <Typography variant='h5' gutterBottom>
        JSON Editor
      </Typography>
      <Box sx={{ mb: 2 }}>
        <Button variant='contained' onClick={handleOpenFile} sx={{ mr: 2 }}>
          Open JSON File
        </Button>
        <Button
          variant='contained'
          color='primary'
          onClick={handleSaveFile}
          disabled={!filePath}
        >
          Save JSON File
        </Button>
      </Box>
      {error && (
        <Typography color='error' sx={{ mb: 2 }}>
          {error}
        </Typography>
      )}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 2 }}>
        <Typography variant='h6'>Editable JSON</Typography>
        {Object.entries(editableJson).map(([key, value]) => (
          <JsonEntry
            key={key}
            entryKey={key}
            entryValue={value}
            onUpdateEntry={handleUpdateEntry}
            onDeleteEntry={handleDeleteEntry}
            onAddArrayItem={handleAddArrayItem}
            onDeleteArrayItem={handleDeleteArrayItem}
            onUpdateArrayItem={handleUpdateArrayItem}
          />
        ))}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            mt: 2,
            p: 1,
            border: '1px dashed #ccc',
            borderRadius: '4px'
          }}
        >
          <TextField
            variant='outlined'
            size='small'
            placeholder='New Key'
            value={newEntryKey}
            onChange={(e) => setNewEntryKey(e.target.value)}
            sx={{
              width: '150px',
              mr: 1,
              '& .MuiOutlinedInput-input': { py: '8.5px', px: '14px' }
            }}
          />
          <Typography variant='body1' sx={{ mr: 1 }}>
            :
          </Typography>
          <TextField
            variant='outlined'
            size='small'
            placeholder='New Value (e.g., "string", 123, [1, 2], {"a": 1})'
            value={newEntryValue}
            onChange={(e) => setNewEntryValue(e.target.value)}
            sx={{
              flexGrow: 1,
              mr: 1,
              '& .MuiOutlinedInput-input': { py: '8.5px', px: '14px' }
            }}
          />
          <Button
            variant='contained'
            onClick={() => {
              handleAddEntry(newEntryKey, newEntryValue);
              setNewEntryKey('');
              setNewEntryValue('');
            }}
            startIcon={<AddIcon />}
          >
            Add New Entry
          </Button>
        </Box>
      </Box>
      {/* This textarea is kept for debugging/raw content view, but the primary interaction is above */}
      <Typography variant='h6' sx={{ mt: 4 }}>
        Raw JSON Content
      </Typography>
      <TextareaAutosize
        minRows={10}
        maxRows={20}
        placeholder='Raw JSON content (for debugging/direct editing)'
        value={jsonContent}
        onChange={(e) => {
          setJsonContent(e.target.value);
          parseAndSetJson(e.target.value);
        }}
        style={{
          width: '100%',
          padding: '10px',
          border: '1px solid #ccc',
          borderRadius: '4px',
          fontFamily: 'monospace',
          fontSize: '1rem',
          marginTop: '10px'
        }}
      />
    </Box>
  );
};

export default JsonEditor;
