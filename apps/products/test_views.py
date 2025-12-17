from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
def test_endpoint(request):
    if request.method == 'GET':
        return Response({'message': 'GET works'})
    elif request.method == 'POST':
        return Response({'message': 'POST works', 'data': request.data}, status=status.HTTP_201_CREATED)
