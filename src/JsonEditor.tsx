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

// JsonEditorの外でJsonEntryコンポーネントを定義し、フックルールの違反を回避する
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
    const paddingLeft = indent * 20; // インデントはレベルごとに20px

    const [currentKey, setCurrentKey] = useState(entryKey);
    const [currentValue, setCurrentValue] = useState(
      isArray || isObject
        ? JSON.stringify(entryValue, null, 2)
        : String(entryValue)
    );
    const [newArrayItem, setNewArrayItem] = useState('');

    // トップレベルまたは直接ネストされたオブジェクトのキーのみ編集を許可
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
                追加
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
        const content = await readTextFile(selectedPath); // まず内容を読み取る
        console.log(
          'File content read:',
          content ? content.substring(0, 100) : '(empty or null content)'
        ); // 最初の100文字を記録する
        setJsonContent(content); // 生の内容をテキストエリアに保持する
        setError(null);
        parseAndSetJson(content); // 今すぐ内容を解析する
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
      setEditableJson({}); // エラー時にJSONをクリアすることを保証する
    }
  };

  const handleSaveFile = async () => {
    console.log('Saving to path:', filePath);
    if (!filePath) {
      setError('No file is open to save.');
      return;
    }
    try {
      // 編集されたJSONを保存し、単にテキストエリアの内容を保存しないようにする
      const contentToSave = JSON.stringify(editableJson, null, 2);
      await writeTextFile(filePath, contentToSave); // 編集された内容を保存
      setJsonContent(contentToSave); // 表示の一貫性のためにテキストエリアを更新
      setError(null);
      alert('ファイルが正常に保存されました！');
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
      // 値をJSONとして解析し、失敗した場合は文字列として扱う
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
      // キーが変更された場合、古いキーを削除して新しいキーを追加する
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
          開く
        </Button>
        <Button
          variant='contained'
          color='primary'
          onClick={handleSaveFile}
          disabled={!filePath}
        >
          保存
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
            placeholder='新しいキー'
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
            placeholder='新しい値（例："文字列", 123, [1, 2], {"a": 1}）'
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
            新しいエントリを追加
          </Button>
        </Box>
      </Box>
      {/* このテキストエリアはデバッグ/生のコンテンツ表示用に保持されていますが、主な操作は上記で行います */}
      <Typography variant='h6' sx={{ mt: 4 }}>
        生のJSON内容
      </Typography>
      <TextareaAutosize
        minRows={10}
        maxRows={20}
        placeholder='デバッグ/直接編集用の生のJSON内容'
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
