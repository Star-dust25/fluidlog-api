import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BalonGasIcon, BidonAguaIcon } from '@/components/ui/custom-icons';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';
import { useFormValidation } from '@/hooks/useFormValidation';
import { API_ENDPOINTS } from '@/constants/api';
import { apiClient } from '@/services/apiClient';

interface AddProductoModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AddProductoModal({
  visible,
  onClose,
  onSuccess,
}: AddProductoModalProps) {
  const insets = useSafeAreaInsets();
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [precio, setPrecio] = useState('');
  const [stockActual, setStockActual] = useState('');
  const [stockVacio, setStockVacio] = useState('');
  const [tipo, setTipo] = useState<'BALON_GAS' | 'BIDON_AGUA'>('BALON_GAS');
  const [loading, setLoading] = useState(false);

  const { getError, setFieldError, clearFieldError, clearAllErrors } = useFormValidation();

  const validateFields = (): boolean => {
    clearAllErrors();
    let isValid = true;

    if (!nombre.trim()) {
      setFieldError('nombre', 'El nombre es requerido');
      isValid = false;
    }

    if (!precio.trim() || parseFloat(precio) <= 0) {
      setFieldError('precio', 'Ingresa un precio válido');
      isValid = false;
    }

    if (parseInt(stockActual || '0', 10) < 0) {
      setFieldError('stockActual', 'Ingresa una cantidad válida');
      isValid = false;
    }

    if (parseInt(stockVacio || '0', 10) < 0) {
      setFieldError('stockVacio', 'Ingresa una cantidad válida (mínimo 0)');
      isValid = false;
    }

    return isValid;
  };

  const handleSubmit = async () => {
    if (!validateFields()) return;

    setLoading(true);
    try {
      await apiClient(API_ENDPOINTS.PRODUCTOS, {
        method: 'POST',
        body: {
          nombre: nombre.trim(),
          descripcion: descripcion.trim() || null,
          precio: parseFloat(precio),
          stockActual: parseInt(stockActual) || 0,
          cantidadInicialVacio: parseInt(stockVacio, 10) || 0,
          tipo,
          activo: true,
        },
      });
      handleClose();
      onSuccess();
    } catch (error: any) {
      const msg: string = error.message || 'Error al agregar producto';
      if (msg.toLowerCase().includes('ya existe')) {
        setFieldError('nombre', msg);
      } else {
        Alert.alert('Error', msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setNombre('');
    setDescripcion('');
    setPrecio('');
    setStockActual('');
    setStockVacio('');
    setTipo('BALON_GAS');
    clearAllErrors();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Agregar Producto</Text>
            <TouchableOpacity onPress={handleClose}>
              <Ionicons name="close" size={28} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.form}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Tipo de Producto</Text>
              <View style={styles.tipoButtons}>
                <TouchableOpacity
                  style={[styles.tipoButton, tipo === 'BALON_GAS' && styles.tipoButtonActive]}
                  onPress={() => setTipo('BALON_GAS')}
                >
                  <BalonGasIcon size={24} color={tipo === 'BALON_GAS' ? '#FFFFFF' : '#6B7280'} />
                  <Text style={[styles.tipoButtonText, tipo === 'BALON_GAS' && styles.tipoButtonTextActive]}>
                    Balón Gas
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.tipoButton, tipo === 'BIDON_AGUA' && styles.tipoButtonActive]}
                  onPress={() => setTipo('BIDON_AGUA')}
                >
                  <BidonAguaIcon size={24} color={tipo === 'BIDON_AGUA' ? '#FFFFFF' : '#6B7280'} />
                  <Text style={[styles.tipoButtonText, tipo === 'BIDON_AGUA' && styles.tipoButtonTextActive]}>
                    Bidón Agua
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.infoBox}>
              <Ionicons name="information-circle-outline" size={18} color="#315762" />
              <Text style={styles.infoText}>
                Si no hay registros de CARGA o VACIO para esta marca, se crearán automáticamente.
              </Text>
            </View>

            <Input
              label="Marca / Nombre"
              placeholder="Ej: Progas, Primax, Limagas"
              value={nombre}
              onChangeText={(text) => {
                setNombre(text);
                if (getError('nombre')) clearFieldError('nombre');
              }}
              error={getError('nombre')}
              editable={!loading}
            />

            <Input
              label="Descripción (Opcional)"
              placeholder="Observaciones adicionales"
              value={descripcion}
              onChangeText={setDescripcion}
              editable={!loading}
              multiline
              numberOfLines={2}
            />

            <Input
              label="Precio Unitario (S/)"
              placeholder="0.00"
              value={precio}
              onChangeText={(text) => {
                const numericText = text.replace(/[^0-9.]/g, '');
                const parts = numericText.split('.');
                const validText = parts.length > 2
                  ? parts[0] + '.' + parts.slice(1).join('')
                  : numericText;
                setPrecio(validText);
                if (getError('precio')) clearFieldError('precio');
              }}
              error={getError('precio')}
              keyboardType="decimal-pad"
              editable={!loading}
            />

            <Input
              label="Cantidad Inicial (CARGA)"
              placeholder="0"
              value={stockActual}
              onChangeText={(text) => {
                setStockActual(text.replace(/[^0-9]/g, ''));
                if (getError('stockActual')) clearFieldError('stockActual');
              }}
              error={getError('stockActual')}
              keyboardType="number-pad"
              editable={!loading}
            />

            <Input
              label="Cantidad Inicial (VACÍO)"
              placeholder="0"
              value={stockVacio}
              onChangeText={(text) => {
                setStockVacio(text.replace(/[^0-9]/g, ''));
                if (getError('stockVacio')) clearFieldError('stockVacio');
              }}
              error={getError('stockVacio')}
              keyboardType="number-pad"
              editable={!loading}
            />
          </ScrollView>

          <View style={[styles.buttonsContainer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Button title="Cancelar" variant="outline" onPress={handleClose} disabled={loading} style={styles.button} />
            <Button title="Agregar" variant="primary" onPress={handleSubmit} isLoading={loading} style={styles.button} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 0,
    paddingBottom: 0,
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    width: '100%',
    maxWidth: 700,
    alignSelf: 'center',
    maxHeight: '90%',
    paddingBottom: 36,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
  },
  form: {
    padding: 20,
  },
  fieldGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  tipoButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  tipoButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  tipoButtonActive: {
    backgroundColor: '#315762',
    borderColor: '#315762',
  },
  tipoButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  tipoButtonTextActive: {
    color: '#FFFFFF',
  },
  buttonsContainer: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 16,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  button: {
    flex: 1,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    padding: 12,
    marginBottom: 4,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#1E40AF',
    lineHeight: 18,
  },
});
