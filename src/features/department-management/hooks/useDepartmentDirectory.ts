import React from 'react';
import {
  detailFailure,
  DirectoryAccessError,
  type DetailStatus,
} from '@/features/product-management/api/directoryDetail';
import { errorStatus } from '@/lib/api/errorShape';
import { parseDepartment, parseDepartments } from '../api/departmentAdapters';
import { fetchDepartmentResponse, fetchDepartmentsResponse } from '../api/departmentApi';
import type { Department, RequestFailure } from '../types';

/** The departments of a product, or on the detail page only the requested one. */
export function useDepartmentDirectory({
  productId,
  isDetail,
  requestedDepartmentId,
}: {
  productId: number | null;
  isDetail: boolean;
  /** Null when the id in the URL is not valid. */
  requestedDepartmentId: number | null;
}) {
  const [departments, setDepartments] = React.useState<Department[]>([]);
  const [failure, setFailure] = React.useState<RequestFailure | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [detailStatus, setDetailStatus] = React.useState<DetailStatus>('loading');
  const [selectedDepartment, setSelectedDepartment] = React.useState<Department | null>(null);
  const latestRequest = React.useRef(0);
  const mounted = React.useRef(true);
  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const fetchDepartments = React.useCallback(async () => {
    if (!productId) return;
    const request = ++latestRequest.current;
    const isCurrent = () => mounted.current && request === latestRequest.current;

    const loadDetail = async () => {
      setDetailStatus('loading');
      if (!requestedDepartmentId) {
        setDetailStatus('not-found');
        return;
      }
      const response = await fetchDepartmentResponse(productId, requestedDepartmentId);
      if (!response.ok) throw new DirectoryAccessError(response.status);
      const payload = await response.json();
      if (!isCurrent()) return;
      const department = parseDepartment(payload.department ?? payload, productId);
      if (department.id !== requestedDepartmentId || Number(department.productId) !== Number(productId)) {
        setDetailStatus('not-found');
        return;
      }
      setSelectedDepartment(department);
      setDetailStatus('ready');
    };
    const loadList = async () => {
      const response = await fetchDepartmentsResponse(productId);
      if (!response.ok) throw new DirectoryAccessError(response.status);
      const data = await response.json();
      if (isCurrent()) setDepartments(parseDepartments(data, productId));
    };

    try {
      setLoading(true);
      setFailure(null);
      await (isDetail ? loadDetail() : loadList());
    } catch (error) {
      if (!isCurrent()) return;
      if (isDetail) {
        setSelectedDepartment(null);
        setDetailStatus(detailFailure(error));
      } else {
        setFailure({ status: errorStatus(error) });
        if (errorStatus(error) === 403) setDepartments([]);
      }
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [productId, isDetail, requestedDepartmentId]);

  return {
    departments,
    failure,
    loading,
    detailStatus,
    selectedDepartment,
    clearSelectedDepartment: () => setSelectedDepartment(null),
    fetchDepartments,
  };
}
